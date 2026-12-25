/**
 * Wings of skin for a creature of parts (creature-parts.js): an arm with flesh on it, fingers grown out into struts, and sheets of leather between them and the
 * flank. A beast has as many pairs as its recipe says; each beats after the one before it.
 *
 * ```js
 * import { trunk } from 'roamwright/geometry/animals/creature-parts.js';
 * import { createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';
 * import { wings } from 'roamwright/geometry/animals/creature-wings.js';
 *
 * const shape = createCreatureShape();
 * const { shoulders } = trunk(shape, { high: 2 });
 * wings(shape, { at: shoulders.at, fits: shoulders, span: 14, fingers: 5 }); // a pair
 * ```
 *
 * @level part
 * @need wings of skin for a dragon, a bat or a beast of my own, one pair or many
 * @module
 */
import { Vector3 } from 'three';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { DRAKE } from './drake-build.js';
import { MOST_WINGS } from './limbed-wing.js';

const AT = new Vector3(),
  // The wing the others are shares of, each length against how far it reaches out from its shoulder.
  [{ arm: ARM, tips: TIPS, folded: FOLDED, thick: THICK, leather: LEATHER, claw: CLAW }] = DRAKE.wings,
  [ROOT] = ARM.at,
  REACH = TIPS[0][0] - ROOT[0],
  shareOf = at => at.map((v, c) => (v - ROOT[c]) / REACH),
  ELBOW = shareOf(ARM.at[1]),
  WRIST = shareOf(ARM.at[2]),
  ENDS = TIPS.map(shareOf);

// The outline of the body where a wing is rooted: its middle, how far to its back and its belly, and half its breadth.
function bodyAt({ runs: { tail, trunk, neck } }, z) {
  const rows = [...tail, ...trunk, ...neck],
    next = rows.findIndex(row => row[1] >= z);
  if (next < 1) return (next ? rows.at(-1) : rows[0]) ?? [0, 0, 0, 0, 0];
  const [a, b] = [rows[next - 1], rows[next]];
  return a.slice(0, 5).map((v, c) => lerp(v, b[c], (z - a[1]) / (b[1] - a[1] || 1)));
}

/**
 * A pair of wings of skin. `span` is from tip to tip, three and a half times the trunk's length if not said; `broad` how far the sheets reach back, `sweep` how far
 * the whole wing is turned back, `raise` how far up, radians. `fingers` are the struts, `scallop` how deep the hem is drawn in between two of them, `torn` how ragged
 * it is, `sag` how slack it hangs. `arm` is how stout the arm is, `claw` the free claw at the wrist. `root` is how far along the flank the sheet is held, `set` how
 * far ahead of its joint the wing grows; both follow from the body if not said. Stands on `trunk.shoulders`, `trunk.middle`, `trunk.hips` or `trunk.back`. Joint:
 * `wrist`.
 */
export const wings = definePart(
  'wings',
  {
    span: [null, 0.02, 200, 'm'],
    broad: [1, 0.25, 2.5, 'times'],
    sweep: [0, -0.8, 1, 'radians'],
    raise: [0, -0.5, 1, 'radians'],
    fingers: [4, 2, 9],
    scallop: [0.16, 0, 0.6],
    torn: [0.3, 0, 1],
    sag: [0.07, 0, 0.4],
    arm: [1, 0.3, 3, 'times'],
    claw: [1, 0, 4, 'times'],
    root: [null, 0.01, 60, 'm'],
    set: [null, -30, 30, 'm'],
  },
  (shape, { at, fits, span, broad, sweep, raise, fingers, scallop, torn, sag, arm, claw, root, set }) => {
    if (shape.wings.length === MOST_WINGS) throw new Error(`A creature has no more than ${MOST_WINGS} pairs of wings`);
    const { trunk } = shape.runs,
      long = trunk.length ? trunk.at(-1)[1] - trunk[0][1] : (span ?? 1) / 3.5,
      on = fits?.bone ?? 'chest',
      deep = fits?.rise ?? 0,
      joint = at ? AT.setFromMatrixPosition(at).z : 0,
      // clear of the leg that stands on the same place
      z = joint + (set ?? { chest: -0.55, hips: 0.6, spine: 0 }[on] * deep),
      [mid, , up, down, half] = bodyAt(shape, z),
      [x, y] = [0.78 * half, mid + up - 0.22 * (up + down)],
      reach = 0.5 * (span ?? 3.5 * long) - x,
      [cosY, sinY, cosZ, sinZ] = [Math.cos(sweep), Math.sin(sweep), Math.cos(raise), Math.sin(raise)],
      // a place of the wing, told in shares of its reach
      put = ([out, high, along]) => {
        const [o, a] = [out * cosY + along * sinY, along * cosY - out * sinY];
        return [x + (o * cosZ - high * sinZ) * reach, y + (o * sinZ + high * cosZ) * reach, z + a * reach];
      },
      tips = Array.from({ length: fingers }, (_, i) => {
        const s = (i / (fingers - 1)) * (ENDS.length - 1),
          from = Math.min(ENDS.length - 2, Math.floor(s)),
          [out, high, along] = ENDS[from].map((v, c) => lerp(v, ENDS[from + 1][c], s - from));
        return put([out, high, ENDS[0][2] + (along - ENDS[0][2]) * broad]);
      }),
      held = Math.min(root ?? 0.24 * reach * Math.sqrt(broad), Math.max(0.1 * long, z - (trunk[0]?.[1] ?? -Infinity))),
      thick = v => v * reach * arm,
      [elbow, wrist] = [put(ELBOW), put(WRIST)];
    shape.wings.push({
      arm: {
        on,
        at: [[x, y, z], elbow, wrist],
        flesh: ARM.flesh.map(r => thick(r / REACH)),
        blade: [
          [0.46 * half, y - 0.05 * down, z - 0.045 * reach, 0.36 * half * Math.min(1.4, arm)],
          [0.46 * half, y - 0.14 * down, z + 0.05 * reach, 0.34 * half * Math.min(1.4, arm)],
        ],
      },
      folded: FOLDED,
      tips,
      thick: thick(THICK / REACH),
      flank: [0.12, 0.42, 0.72, 1].map(share => {
        const [middle, along, above, , wide] = bodyAt(shape, z - share * held);
        return [0.9 * wide, middle + 0.28 * above, Number.isFinite(along) ? z - share * held : along];
      }),
      scallop,
      sag,
      torn,
      claw: (claw * CLAW * reach) / REACH,
      leather: (LEATHER * reach) / REACH,
    });
    return {
      wrist: {
        ...jointAt({}, 0),
        at: jointAt({}, 0)
          .at.clone()
          .setPosition(...wrist),
        wide: 2 * thick(ARM.flesh[3] / REACH),
        bone: 'chest',
      },
    };
  },
);
