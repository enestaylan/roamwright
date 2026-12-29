/**
 * A raised water taking the earth forms of earth-forms.js (ramps, banks, ridges) as its level rises and falls.
 *
 * ```js
 * const bank = [[[0, 2, 0], [4, 2, 0]], [[0, 0.5, 6], [4, 0.5, 6]]];
 * const { at } = drowning(bank, { ground: groundAt });
 * const rows = at(1.2); // with the water at 1.2 m
 * ```
 *
 * @level part
 * @need banks, ramps and fords that go under as the water rises
 * @module
 */

import { clamp, eased, lerp } from '../../math/numbers/scalar.js';
import { EARTH_FORM } from './earth-rows.js';

const HOLD = 3, // the power the held-up floor falls away with from the shore: a skin held up far from the water reads as a pale patch on the sand
  DROWN = EARTH_FORM.drown,
  GRADE = 1.5; // metres either side of a corner at which the ground's slope is read

/**
 * A raised water taking a form of earth as its level rises and falls (a flood coming up a basin, a tide): the ground under every
 * corner and the height it was laid at are read once, so `at(level)` drowns the rows in place for any level, from those heights,
 * and gives them back. A corner laid `h` over ground that stands `rise` metres over the water is left
 * - as it was laid, `reach` metres or more over the water;
 * - settling into the land otherwise: standing `h * s` over the ground, `s` easing from none at `shore` to all at `reach`, but
 *   never under a floor `clear * (1 - u)^3` (`u` from 0 at the shore to 1 at the reach, the floor falling away fast so a hand-width of it is held near the shore only), so a thin edge is held up to the water
 *   rather than lying as a skin within a hand's depth of the ground, which the ground's own mesh (a grid, coarser far off) shows
 *   through in patches;
 * - diving from `cut` metres over the water down the land, over `dive` metres of the ground's own run, to `deep` under the
 *   ground, so the form crosses the ground steeply along the ground's own contour at the water's edge and ends in a short slope,
 *   not a skin and not a step; the fall is continuous in the level and along the ground;
 * - a corner left standing under `skin` metres over the ground is taken under it, smoothly (the height it would stand at, eased
 *   to none at nothing), as the water nears (not at the reach, where the form is as laid), so no skin of a thin edge shows through the ground's coarse mesh in a pale patch;
 * - a corner laid at or under the ground goes on down to `deep` under it as the water comes to the shore.
 * Lay the rows again after `at` ({@link geometry/land/earth-forms!layEarthRows | layEarthRows}, or {@link geometry/land/earth-forms!layPosedRows | layPosedRows}, which collapses a quad a water took whole). Rows
 * laid about `dive` apart or closer (a ramp's `along` and `across`) let the dive follow the contour closely.
 * @param {number[][][]} rows - Rows of `[x, y, z]` points, as {@link geometry/land/earth-rows!rampRows | rampRows}, {@link geometry/land/earth-rows!bankRows | bankRows} and {@link geometry/land/earth-rows!ridgeRows | ridgeRows} lay them.
 * @param {{ ground: (x: number, z: number) => number, reach?: number, shore?: number, clear?: number, deep?: number, cut?: number, dive?: number, skin?: number }} water -
 *   The land's ground; any of `EARTH_FORM.drown` in place of its default.
 * @returns {{ at(level: number): number[][][], changed: boolean }} `at` drowns the rows to the water's level and returns them;
 *   `changed` says whether the last `at` moved any corner (not when the water was and is out of reach of all of them), so a
 *   caller lays them again only then.
 */
export function drowning(
  rows,
  {
    ground,
    reach = DROWN.reach,
    shore = DROWN.shore,
    clear = DROWN.clear,
    deep = DROWN.deep,
    cut = DROWN.cut,
    dive = DROWN.dive,
    skin = DROWN.skin,
  },
) {
  // a height over the ground a form is left at: a skin of under `skin` metres lies under the ground, easing down as it thins and as the water nears
  const thin = (h, u) => lerp(h, lerp(-deep, h, eased(clamp(h / skin, 0, 1))), 1 - u),
    laid = [],
    lows = [],
    runs = []; // the ground's rise over a metre of its run at each corner, so a dive of `dive` metres falls over so much rise
  for (const row of rows)
    for (const [x, y, z] of row) {
      const slopeX = ground(x + GRADE, z) - ground(x - GRADE, z),
        slopeZ = ground(x, z + GRADE) - ground(x, z - GRADE);
      laid.push(y);
      lows.push(ground(x, z));
      runs.push(Math.max(DROWN.flat, Math.hypot(slopeX, slopeZ) / (2 * GRADE)));
    }
  // the water is out of reach of every corner when the lowest ground is `far` over it
  const far = Math.max(reach, cut + dive * Math.max(...runs)),
    lowest = lows.length ? Math.min(...lows) : Infinity;
  let dry = true; // the rows are as laid
  const water = {
    changed: false,
    at(level) {
      const out = lowest - level >= far;
      water.changed = !(out && dry);
      if (!water.changed) return rows;
      dry = out;
      let k = 0;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        for (let j = 0; j < row.length; j++, k++) {
          const point = row[j],
            y = laid[k],
            ground = lows[k],
            rise = ground - level,
            span = runs[k] * dive;
          if (rise >= reach && rise >= cut + span) {
            point[1] = y;
            continue;
          }
          const u = clamp((rise - shore) / (reach - shore), 0, 1),
            stands = y - ground;
          point[1] =
            ground +
            (stands <= 0
              ? lerp(-deep, stands, u)
              : lerp(-deep, thin(Math.max(stands * eased(u), clear * (1 - u) ** HOLD), u), eased(clamp((rise - cut) / span, 0, 1))));
        }
      }
      return rows;
    },
  };
  return water;
}
