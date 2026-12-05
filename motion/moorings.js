/**
 * The vessels moored by a world's builders, waiting to be raised as one fleet (rendering/moored-fleet.js). It needs no page, so
 * a worker's pass can note its berths and the page moor them after, each to the same kind, named (a spec sent from a worker is
 * a copy, so it is found again by its name).
 * @module
 */
import { TAU } from '../math/scalar.js';

/**
 * Makes a register of moorings.
 *
 * @param {Record<string, object>} kinds - Every vessel spec a harbour moors, by name (the names say which a worker meant).
 * @returns {{ moor: Function, noteMoorings: Function, moorAll: Function, moored: Map<object, { spec: object, berths: object[] }> }}
 *   moor(spec, x, y, z, ry, len, R, out) moors a vessel of the spec at (x, y, z), her bow to `ry` as a prop's front (+z turned
 *   by ry), `len` metres long; a fishing boat is given `out`, the way from her berth to open water ([x, z], a metre long), to
 *   put out by day. Each berth is `{ x, y, z, ry, k, ph, tone, out }` (her scale, swell phase and tint drawn from R).
 *   noteMoorings() notes the moorings made from here on instead of mooring them; the function it returns ends the noting and
 *   gives them, in order, as [the kind's name, berth]. moorAll(list) moors berths as noted. `moored` holds each kind's berths
 *   until a fleet raises them.
 */
export function createMoorings(kinds) {
  const moored = new Map(); // spec -> the berths waiting to be raised: { spec, berths }
  let noted = null; // while a pass notes its moorings: [spec, berth] of each, in the order they were made

  const berthOf = (spec, berth) => {
    let kind = moored.get(spec);
    if (!kind) moored.set(spec, (kind = { spec, berths: [] }));
    kind.berths.push(berth);
  };
  function moor(spec, x, y, z, ry, len, R, out = null) {
    const berth = { x, y, z, ry: ry + Math.PI, k: len / spec.len, ph: R() * TAU, tone: 0.9 + R() * 0.2, out };
    if (noted) noted.push([spec, berth]);
    else berthOf(spec, berth);
  }
  function noteMoorings() {
    noted = [];
    return () => {
      const list = noted.map(([spec, berth]) => [Object.keys(kinds).find(name => kinds[name] === spec), berth]);
      noted = null;
      return list;
    };
  }
  function moorAll(list) {
    for (const [name, berth] of list) berthOf(kinds[name], berth);
  }

  return { moor, noteMoorings, moorAll, moored };
}
