/**
 * A long hearth of kerbed stone, for the middle of a hall or a longhouse: ash, embers, logs, and firedogs with their spit. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildLonghouseHearth } from 'roamwright/geometry/towns/longhouse-hearth.js';
 *
 * const stone = new GeometryBuilder(),
 *   wood = new GeometryBuilder();
 * const { fireSite } = buildLonghouseHearth({ stone, wood }, { x: 2, z: -1 }); // where its fire and its smoke are
 * ```
 *
 * @level part
 * @need a hearth for the middle of a hall
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';

const IRON = 0x2a2a2d; // sRGB

/**
 * Builds a central stone-kerbed longhouse hearthstone for an interior room (or builder bundle):
 * dressed flagstone curb, sunken ash bed, crossed charred hearth logs, glowing ember bed and
 * optional iron spit posts, returning a fire-site record compatible with room fire/smoke systems.
 *
 * @param {object} target - Room object (`R.B.stone`, `R.B.wood`, `R.B.metal`) or `{ stone, wood, ember?, iron? }`.
 * @param {object} [options]
 * @param {number} [options.x=0] - The centre's X in room/builder space, metres.
 * @param {number} [options.y=0] - Floor Y in metres.
 * @param {number} [options.z=0] - The centre's Z in metres.
 * @param {number} [options.width=2.1] - Hearth width along X, metres.
 * @param {number} [options.length=3.2] - Hearth length along Z, metres.
 * @param {number} [options.kerbHeight=0.22] - Stone kerb height above floor, metres.
 * @param {number} [options.stoneTone=0x7c756a] - Kerb & flagstone sRGB hex.
 * @param {number} [options.logTone=0x352619] - Hearth log sRGB hex.
 * @param {boolean} [options.lit=true] - Include ember bed and fire-site record.
 * @param {string} [options.space] - Optional space id for the returned fire site.
 * @param {() => number} [options.random] - Seeded PRNG.
 * @param {object} [options.U] - Unit shapes (`defaultUnitShapes()`).
 * @returns {{ bounds: { x: number, y: number, z: number, width: number, length: number }, fireSite: object | null }}
 */
export function buildLonghouseHearth(target, options = {}) {
  const {
    x = 0,
    y = 0,
    z = 0,
    width = 2.1,
    length = 3.2,
    kerbHeight = 0.22,
    stoneTone = 0x7c756a,
    logTone = 0x352619,
    lit = true,
    space = null,
    random = mulberry32(31),
    U: shapes = defaultUnitShapes(),
  } = options;
  const B = target.B ?? target,
    stone = B.stone,
    wood = B.wood ?? stone,
    iron = B.iron ?? (B.trim ? wood : B.metal) ?? wood, // a house kit's metal is sheets of lead
    ember = B.ember ?? B.cloth ?? stone,
    stoneCol = C(stoneTone, 0.08, random),
    ashCol = [0.16, 0.15, 0.14],
    logCol = C(logTone, 0.12, random),
    emberCol = lit ? [0.85, 0.28, 0.06] : [0.09, 0.08, 0.08],
    ironCol = C(IRON),
    kerbW = 0.28,
    hw = width * 0.5,
    halfLong = length * 0.5;

  // Flat hearthstone slab and raised kerb stones around all four sides
  stone.box(x, y, z, width + 0.36, 0.06, length + 0.36, dim(stoneCol, 0.92));
  for (const sg of [-1, 1]) {
    stone.box(x, y + 0.05, z + sg * (halfLong - kerbW * 0.5), width, kerbHeight, kerbW, dim(stoneCol, 0.96 + 0.06 * sg));
    stone.box(x + sg * (hw - kerbW * 0.5), y + 0.05, z, kerbW, kerbHeight, length - kerbW * 2, dim(stoneCol, 0.94));
  }
  // Ash bed & central ember pile
  stone.box(x, y + 0.06, z, width - kerbW * 2 - 0.06, 0.08, length - kerbW * 2 - 0.06, ashCol);
  ember.add(shapes.sph, emberCol, TRS(x, y + 0.14, z, width * 0.42, 0.16, length * 0.48));

  // Crossed firewood logs stacked in the pit
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + (random() - 0.5) * 0.35,
      ox = (random() - 0.5) * 0.18,
      oz = (random() - 0.5) * 0.28;
    wood.add(
      shapes.cyl6,
      dim(logCol, 0.8 + random() * 0.3),
      TRS(x + ox, y + 0.18 + i * 0.04, z + oz, 0.13, 0.95 + random() * 0.3, 0.13, a, Math.PI / 2 - 0.18),
    );
  }

  // Paired iron firedogs / spit uprights at either end of the hearthstone
  for (const sg of [-1, 1]) {
    const ez = z + sg * (halfLong - kerbW - 0.22);
    iron.box(x, y + 0.06, ez, 0.07, 0.62, 0.07, ironCol);
    iron.box(x, y + 0.08, ez, 0.44, 0.06, 0.07, ironCol);
  }
  const spitHalf = Math.max(0.4, halfLong - kerbW - 0.18);
  stick(iron, [x, y + 0.62, z - spitHalf], [x, y + 0.62, z + spitHalf], 0.026, ironCol, shapes.cyl6);

  const fireSite = lit
    ? { space, type: 'fire', x, y: y + 0.26, z, rate: 1.0, size: 0.72, hot: 1, soot: 0.35, lift: 1.4, light: 1.1 }
    : null;
  if (lit && typeof target.addSite === 'function') target.addSite(fireSite);

  return { bounds: { x, y, z, width, length }, fireSite };
}
