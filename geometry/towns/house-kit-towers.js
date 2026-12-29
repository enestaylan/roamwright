/**
 * A house kit's slender towers: a minaret or a spire tower (town-minaret.js) built in place of a house, so a town's quarter draws it
 * in detail near the viewer and the caller's far parts stand in for it beyond. Worker-safe.
 *
 * ```js
 * const { minaret } = createKitTowers({ U: createUnitShapes() });
 * ```
 *
 * @level whole
 * @need a slender tower or a minaret among a town's houses
 * @module
 */

import { C, TRS } from '../builder/primitives.js';
import { towerParts } from './town-minaret.js';

/** How much a tower's stone and cap colours vary from one tower to the next. */
const JITTER = 0.04;

/**
 * The house kit's tower builds, bound to its shapes.
 * @param {object} o
 * @param {object} o.U - The unit shapes (`box`, and the rounder `cyl16`, `cone16` and `dome16` where the kit has them).
 * @returns {{ minaret: Function }} `minaret`, called as (kit, random, spec) in place of a house: the tower `spec.tower` gives
 * (`towerParts`'s options: `form` `minaret` or `spire`, its height, radius or width, balconies, cap and colours), its foot's
 * middle at the spec's origin, turned by the spec's `rot`, laid in the kit's stone.
 */
export function createKitTowers({ U }) {
  const shapes = { box: U.box, cyl: U.cyl16 ?? U.cyl, cone: U.cone16 ?? U.cone, dome: U.dome16 ?? U.dome };
  function kitMinaret(kit, R, s) {
    const colours = new Map();
    for (const p of towerParts(s.tower)) {
      // one draw for each colour of the tower, so its stone is one stone and its cap one cap
      if (!colours.has(p.col)) colours.set(p.col, C(p.col, JITTER, R));
      kit.stone.add(shapes[p.kind], colours.get(p.col), TRS(p.x, p.y, p.z, p.sx, p.sy, p.sz, p.ry));
    }
  }
  return { minaret: kitMinaret };
}
