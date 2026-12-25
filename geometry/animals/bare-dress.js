/**
 * What a creature without hair wears and is shod with: horns, blades and hooves drawn into a skin of bare hide (geometry/animals/hide-builder.js).
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { HIDE } from './hide-tags.js';
import { C } from '../builder/primitives.js';
import { HORN } from './horny-taper.js';

const POLISH = 0.35, // how horn takes the light
  STREAKS = 9; // round a horn

/**
 * Draws all that a build wears on its bare skin, and paints its hooves.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin, sculpted.
 * @param {{ build: object, level: number, bones: string[], landmarks: object }} body What `limbedWork` hands its `dress`.
 */
function bareDress(builder, { build, level, bones, landmarks }) {
  shoe(builder, build);
  const detail = Math.max(0, level - 1),
    draw = {
      tv: 0,
      raw(x, y, z, nx, ny, nz, r, g, b, bone, other = bone, share = 1) {
        const horny = this.tv === HORN;
        builder.index.push(
          builder.point([x, y, z], [nx, ny, nz], [r, g, b], horny ? [STREAKS, 0.3, HIDE.horn, POLISH] : [200, 0.3, HIDE.grains, 0.2], [
            bone,
            other,
            share,
          ]),
        );
      },
    };
  for (const wear of build.worn) wear(draw, { build, detail, bones, landmarks });
}

// The horn of the hooves, painted on what of the skin lies in it.
function shoe({ position, color, hide }, { hooves, hip }) {
  const shoes = hooves.map(({ at, high, reach, horn }) => ({
    at: at.map(v => v * hip),
    high: high * hip,
    reach: reach * hip,
    horn: C(horn),
  }));
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [Math.abs(position[i]), position[i + 1], position[i + 2]],
      worn = shoes.find(({ at, high, reach }) => y < high && Math.hypot(x - Math.abs(at[0]), z - at[1]) < reach);
    if (!worn) continue;
    const horny = sstep(worn.high, 0.86 * worn.high, y);
    for (let c = 0; c < 3; c++) color[i + c] = lerp(color[i + c], worn.horn[c], horny);
    if (horny > 0.5) hide.splice((i / 3) * 4, 4, STREAKS, 0.3, HIDE.horn, POLISH);
  }
}

export { bareDress };
