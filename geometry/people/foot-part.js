/**
 * A bare foot by itself, with its toes and their nails, up to where the shin begins: for a leg of your own making, a statue, or a giant.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { foot } from 'roamwright/geometry/people/foot-part.js';
 *
 * const into = new GeometryBuilder();
 * foot(into, { skin: 0x3f6fae, side: 'left', toes: 4 });
 * ```
 *
 * @level part
 * @need a bare foot, in any skin
 * @module
 */
import { Matrix4 } from 'three';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { openEdges } from './cloth-cut.js';
import { closeRim } from './close-rim.js';
import { SHIN, footColour, footShares, placedFoot } from './foot-place.js';
import { nailColour } from './limb-colour.js';
import { ovalEnd } from './limb-end.js';

// How long a foot is at an age, beside a grown one (years, times): it is done growing before its owner is
const GROWS = [
    [0, 0.3],
    [1, 0.46],
    [3, 0.59],
    [6, 0.71],
    [10, 0.85],
    [13, 0.95],
    [16, 1],
  ],
  CHILD = [5, 13], // the years over which a child's plump foot becomes a grown one's
  PLUMP = 1.14, // how much broader a small child's is for its length
  WOMAN = { size: 0.92, broad: 0.95 },
  CLOSED = 0.006; // how far the closed shin stands out

const colourOf = colour => (Array.isArray(colour) ? colour : C(colour));

/**
 * How long a foot is at an age, beside a grown man's.
 *
 * @param {number} years How old.
 * @returns {number} Times a grown one's size.
 */
function footSizeAt(years) {
  const next = GROWS.findIndex(([age]) => age > years);
  if (next < 0) return 1;
  const [[from, small], [to, large]] = [GROWS[next - 1], GROWS[next]];
  return lerp(small, large, (years - from) / (to - from));
}

/**
 * A foot. It hangs from its ankle, upright (+y up the shin), and its toes point to +z: put it at a leg's end, or stand it on the ground with
 * the height of its `sole`.
 *
 * `skin` and `nail` are its colours (a nail's is worked out from the skin if not said). `size` is times a grown man's, and by itself what it is at that
 * `age` in years; `build` makes it broader, `fem` smaller and narrower. `toes` it may have two to six. `bend` lifts them, in radians, or lets them
 * down with less than 0. On a leg it takes the form of its end (`fits`), whose middle is then over its ankle.
 *
 * On a skeleton: `bone` moves it, `shin` is the bone of the leg above it, and `ball` the one that turns its toes.
 *
 * Joints: `ankle`, where it hangs; `sole`, out of the ground under the shin's line; `heel`, out behind; `instep`, out of its top; and `toes`, their
 * ends from the great one, a list.
 */
export const foot = definePart(
  'foot',
  {
    skin: [0xb98463],
    nail: [null],
    side: ['right'],
    size: [null, 0.05, 60, 'times'],
    build: [1, 0.6, 2, 'times'],
    age: [30, 0, 120, 'years'],
    fem: [false],
    toes: [5, 2, 6],
    bend: [0, -0.7, 1.2, 'radians'],
    shin: [null],
    ball: [null],
  },
  (into, own) => {
    const { side, age, fem, build, bone, detail, fits } = own;
    if (side !== 'left' && side !== 'right') throw new Error(`foot: side is "${side}", and may be "left" or "right"`);
    const way = side === 'left' ? -1 : 1, // which way along x the great toe is
      frame = own.at ?? new Matrix4(),
      size = own.size ?? footSizeAt(age) * (fem ? lerp(1, WOMAN.size, sstep(9, 16, age)) : 1),
      broad = Math.sqrt(build) * lerp(1, PLUMP, sstep(CHILD[1], CHILD[0], age)) * (fem ? WOMAN.broad : 1),
      made = placedFoot({
        toes: Math.round(own.toes),
        detail,
        way,
        size,
        broad,
        bend: own.bend,
        round: fits?.round ?? (fits?.wide ? ovalEnd(fits.wide / 2, fits.deep / 2) : null),
      }),
      skin = colourOf(own.skin),
      nail = own.nail === null ? nailColour(skin) : colourOf(own.nail),
      tone = [0, 0, 0],
      row = (list, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]],
      // the skin goes with the shin at its end and with the ball before it, and with the foot between; a nail with its toe
      follows = rest => {
        const [above, before] = footShares(rest);
        if (own.shin !== null && above > 0) return [own.shin, above];
        return own.ball !== null && before > 0 ? [own.ball, before] : [bone, 1];
      },
      piece = ({ at, normal, index }, colour, bones) => {
        const from = into.count / 3;
        for (let i = 0; i < at.length / 3; i++) {
          const [other, share] = bones(i);
          into.raw(...row(at, i), ...row(normal, i), ...colour(i), bone, other, 1 - share);
        }
        into.triangles(from, index);
      };
    into.M = frame;
    piece(
      made,
      i => footColour(skin, made, i, tone),
      i => follows(row(made.rest, i)),
    );
    for (const plate of made.nails)
      piece(
        plate,
        () => nail,
        () => [own.ball ?? bone, 1],
      );
    if (!fits) {
      const [rim] = openEdges(made.index),
        shin = own.shin ?? bone,
        add = (at, out) => into.raw(...at, ...out, ...skin, shin);
      closeRim(into, made.at, rim, { put: (i, out) => add(row(made.at, i), out), middle: add, rounded: CLOSED * size });
    }
    into.M = null;

    const onto = (at, turn, wide, on = bone) => ({
      at: frame.clone().multiply(new Matrix4().makeTranslation(...made.placed(at)).multiply(turn)),
      wide: wide * size,
      deep: wide * size,
      bone: on,
    });
    return {
      ankle: jointAt(
        { at: frame, bone: own.shin ?? bone },
        0,
        SHIN.wide * size * broad,
        SHIN.deep * size,
        new Matrix4().makeRotationX(-Math.PI / 2),
      ),
      sole: onto([0, 0, 0], new Matrix4().makeRotationX(Math.PI / 2), 0.07),
      heel: onto([0, 0.032, -0.063], new Matrix4().makeRotationY(Math.PI), 0.05),
      instep: onto([0.004, 0.086, 0.052], new Matrix4().makeRotationX(-1.05), 0.06),
      toes: made.lines.map(line => {
        const [x, y, z, thick] = line[line.length - 1];
        return onto([x, y, z + thick], new Matrix4().makeRotationX(-own.bend), 2 * thick, own.ball ?? bone);
      }),
    };
  },
);

export { footSizeAt };
