/**
 * A house kit's roofs: pitched roofs with eaves, barge boards and ridges, dormers, chimneys and their soot, finials. Worker-safe.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TRS } from '../builder/primitives.js';
import { facePut } from './house-kit-frame.js';
import { kitDecal } from './house-kit-marks.js';
import { agedRidge, agedSlope, roofAge } from './roof-age.js';

/**
 * A house kit's roofs, bound to its shapes, frame, palette and windows.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push (`createKitFrame`).
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette.
 * @param {Function} o.kitWindow - The kit's windows (`createHouseKitOpenings`).
 * @returns {object} `kitGable(kit, house, x, y, z, length, span, rise, ry, roofColour, wallColour, o)`, a pitched roof with real
 * thickness whose ridge runs along local x (length, span and rise in metres; o: `eave`, `over`, `bare`, `full` for its gable
 * ends, dormers and `chimney`/`chimAt`, `timber`, `gmat`); `kitChimney(kit, house, x, z, y0, top)`, a stack with its soot and
 * pots; `kitFinial(kit, y, scale)`, a spike and ball on a roof's top. `house` is the house's values (`R`, its random stream;
 * `tim`, `frame`, `trim`, `chim` colours; `litP`).
 */
export function createHouseKitRoofs({ U: shapes, kitPush, kitPop, palette, kitWindow }) {
  const WARM = palette.windowLight;
  function kitChimney(kit, house, x, z, y0, top) {
    const c = house.chim;
    kit.stone.box(x, y0, z, 0.74, top - y0, 0.74, c);
    kit.stone.box(x, top, z, 0.94, 0.13, 0.94, dim(c, 0.45));
    kit.stone.box(x, top - 0.55, z, 0.765, 0.53, 0.765, dim(c, 0.6)); // under the cap, soot round the mouth of the flue
    for (const [ax, az] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      // and smoke-black run down the stack below it, longest on the lee side
      const o = 0.386,
        capY = top - 0.55,
        hh = Math.min(capY - y0 - 0.1, 0.35 + house.R() * (ax > 0 ? 1.4 : 0.8)),
        px = x + ax * o,
        pz = z + az * o,
        tx = -az * 0.36,
        tz = ax * 0.36;
      if (hh > 0.2)
        kitDecal(
          kit.stain,
          [px - tx, capY - hh, pz - tz],
          [px + tx, capY - hh, pz + tz],
          [px + tx, capY, pz + tz],
          [px - tx, capY, pz - tz],
          [ax, 0, az],
          house.R() * 0.48,
        );
    }
    const two = house.R() < 0.5;
    kit.cloth.add(shapes.taper, [0.3, 0.12, 0.06], TRS(x - (two ? 0.17 : 0), top + 0.13, z, 0.3, 0.46, 0.3));
    if (two) kit.cloth.add(shapes.taper, [0.26, 0.1, 0.05], TRS(x + 0.17, top + 0.13, z, 0.28, 0.38, 0.28));
  }
  function kitDormer(kit, house, u, span, rise, side, roofColour, wallColour) {
    // inside the roof frame (ridge along x), on the +z or -z slope
    const frontZ = span / 2 - 0.4,
      footY = rise * (1 - frontZ / (span / 2)),
      dh = 1.15,
      yt = footY + dh;
    if (yt > rise - 0.3) return;
    const zb = ((1 - yt / rise) * span) / 2,
      dp = frontZ - zb + 0.3,
      dw = 1.25;
    kitPush(u, 0, 0, side > 0 ? 0 : Math.PI);
    kit.wall.box(0, footY - 0.2, frontZ - dp / 2, dw, dh + 0.2, dp, wallColour);
    kitGable(kit, house, 0, yt, frontZ - dp / 2 + 0.06, dp + 0.14, dw, 0.52, Math.PI / 2, roofColour, wallColour, {
      eave: 0.16,
      over: 0.12,
      bare: true,
    });
    kitWindow(kit, facePut(0, dw / 2, frontZ), 0, footY + 0.24, 0.66, 0.74, {
      frame: house.frame,
      lit: house.R() < house.litP ? WARM[1] : null,
      sill: house.trim,
      dry: true,
    });
    kitPop();
  }
  // A pitched roof with real thickness, eaves, barge boards and a ridge; the ridge runs along local x.
  function kitGable(kit, house, x, y, z, length, span, rise, ry, roofColour, wallColour, options = {}) {
    kitPush(x, y, z, ry);
    const rand = house.R,
      eave = options.eave ?? 0.42,
      over = options.over ?? 0.32,
      a = Math.atan2(rise, span / 2),
      slope = Math.hypot(span / 2, rise) + eave,
      sin = Math.sin(a),
      cos = Math.cos(a);
    // a house's roof has aged (roof-age.js); a dormer's or a stall's small one, or one with no rolls of its own, lies straight
    const age = !options.bare && house.dress && length > 3 ? roofAge(house.dress, length) : null;
    if (wallColour)
      (options.gmat || kit.wall).add(age ? shapes.gable : shapes.prism, wallColour, TRS(0, 0, 0, span, rise - 0.04, length, Math.PI / 2));
    for (const side of [1, -1]) {
      if (age) agedSlope(kit.roof, age, { side, length, over, rise, slope, pitch: a, color: roofColour });
      else
        kit.roof.add(
          shapes.box,
          roofColour,
          TRS(0, rise - (sin * slope) / 2, (side * cos * slope) / 2, length + over * 2, 0.15, slope, 0, side * a),
        );
      if (!options.bare)
        for (const e of [1, -1])
          kit.wood.add(
            shapes.box,
            house.tim,
            TRS(e * (length / 2 + over), rise - (sin * slope) / 2 - 0.12, (side * cos * slope) / 2, 0.07, 0.26, slope + 0.02, 0, side * a),
          );
    }
    if (age) agedRidge(kit.roof, age, { length, over, rise, color: dim(roofColour, 0.72) });
    else kit.roof.add(shapes.box, dim(roofColour, 0.72), TRS(0, rise + 0.05, 0, length + over * 2 + 0.05, 0.13, 0.36));
    if (options.full) {
      if (rise > 1.9)
        for (const e of [2, 3]) {
          const put = facePut(e, length / 2, 0);
          if (options.timber) {
            put(kit.wood, shapes.boxF, house.tim, 0, 0, 0.03, 0.17, rise - 0.3, 0.06);
            put(kit.wood, shapes.boxF, house.tim, 0, rise * 0.42, 0.03, span * 0.5, 0.14, 0.06);
            put(kit.wood, shapes.boxF, house.tim, 0, 0, 0.03, span - 0.2, 0.16, 0.06);
          } else
            kitWindow(kit, put, 0, rise * 0.2, 0.6, Math.min(0.8, rise * 0.38), {
              frame: house.frame,
              lit: rand() < house.litP ? WARM[0] : null,
              sill: house.trim,
              drop: Math.max(0.1, rise * 0.2 - 0.25),
            });
        }
      if (rise > 2.3 && length > 5 && rand() < 0.5) {
        const nd = length > 8 ? 2 : 1,
          sg = rand() < 0.5 ? 1 : -1;
        for (let q = 0; q < nd; q++) kitDormer(kit, house, (q + 0.5 - nd / 2) * length * 0.5, span, rise, sg, roofColour, wallColour);
      }
      if (options.chimney) {
        const chimneyU = options.chimAt ? options.chimAt[0] : (rand() - 0.5) * length * 0.6,
          chimneyZ = options.chimAt ? options.chimAt[1] : (rand() < 0.5 ? 1 : -1) * span * (0.12 + rand() * 0.2);
        kitChimney(kit, house, chimneyU, chimneyZ, rise * (1 - Math.abs(chimneyZ) / (span / 2)) - 0.4, rise + 0.5 + rand() * 0.8);
        const side = chimneyZ < 0 ? -1 : 1,
          z0 = Math.abs(chimneyZ) + 0.3,
          z1 = Math.min(z0 + 1.6 + rand() * 1.4, span / 2 + eave * cos - 0.05),
          yy = (z, u) => rise * (1 - z / (span / 2)) + 0.19 / cos - (age ? age.lower(u, z / (cos * slope), side) : 0),
          hw = 0.6;
        if (z1 > z0 + 0.5)
          kitDecal(
            kit.stain,
            [chimneyU - hw * side, yy(z1, chimneyU - hw * side), side * z1],
            [chimneyU + hw * side, yy(z1, chimneyU + hw * side), side * z1],
            [chimneyU + hw * side, yy(z0, chimneyU + hw * side), side * z0],
            [chimneyU - hw * side, yy(z0, chimneyU - hw * side), side * z0],
            [0, cos, side * sin],
            0.5 + rand() * 0.48,
          );
      }
    }
    kitPop();
  }
  function kitFinial(kit, y, s = 1) {
    kit.cloth.add(shapes.cone6, [0.32, 0.26, 0.1], TRS(0, y - 0.1, 0, 0.14 * s, 1.3 * s, 0.14 * s));
    kit.cloth.add(shapes.sph, [0.36, 0.29, 0.1], TRS(0, y + 0.35 * s, 0, 0.3 * s, 0.3 * s, 0.3 * s));
  }

  return { kitChimney, kitFinial, kitGable };
}
