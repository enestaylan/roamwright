/**
 * What people carried before there were bags from shops: a basket or a jug in the left hand, a mallet in the right, a load on a porter's back: a corded bale,
 * a cask, a sack or a skin of water. Each takes other numbers, so that a
 * basket is a fisher's creel or a flower girl's, and a load a pedlar's pack or a hay carrier's bale. They are named among a person's things as those of today
 * (carried-today.js) and dressed people have them by a row (rendering/world/dressed-people.js).
 *
 * ```js
 * const has = [['back load', 0x8a7a5e, { wide: 0.34, high: 0.8 }], ['hand basket', 0x9a7d4e]];
 * const sellsWater = [['back load', 0x3a2618, { of: 'skin', high: 0.7 }]];
 * carriedToday(has, 0.2); // parts for `crowdArrays`
 * carriedNumbers('jug', { high: 0.4 }); // all of a taller one
 * ```
 *
 * @level part
 * @need a basket, a jug, a mallet, a water seller's skin or a porter's load for somebody of a crowd in another time
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { heldAt } from '../../motion/people/hand-grasp.js';
import { HAND_L, HAND_R } from '../bodies/figure-bones.js';
import { C, stick } from '../builder/primitives.js';
import { handle, ring } from './carried-parts.js';
import { loft } from './figure-sculpt.js';

const CORD = C(0x5b4a34),
  WEAVE = 9; // how many rods of a basket stand round it

/** Half the thickness of what the hand closes on, metres. */
export const HANDLES_OF_OLD = Object.freeze({ 'hand basket': 0.007, jug: 0.008, mallet: 0.014 });
/** What is told of each, and what it is when nothing is: metres. */
export const CARRIED_OF_OLD_NUMBERS = Object.freeze({
  'hand basket': { wide: 0.11, deep: 0.18, high: 0.19, narrows: 0.78, full: 0x7d8a4a }, // half its mouth; `full`: the colour of what lies in it, null for empty
  jug: { wide: 0.085, high: 0.26, neck: 0.4 },
  mallet: { long: 0.3, head: 0.2, thick: 0.1, haft: 0x7a6248 },
  'back load': { wide: 0.27, deep: 0.19, high: 0.62, foot: 0.98, cords: 3, saddle: 0x4a3626, of: 'bale' }, // `of`: a name of `BACK_LOADS`
});

/**
 * What a load on a back may be: `body`, its outline from the foot up, `[up, share of its breadth, shade]`, by how many cords go round it; `soft`, how uneven it is
 * round about, where it is round and not square; whether it is of `hide`, and whether cords go round it.
 * @type {Record<string, { body: (cords: number) => number[][], soft?: number, hide?: boolean, corded?: boolean }>}
 */
export const BACK_LOADS = Object.freeze({
  bale: { corded: true, body: corded },
  sack: { soft: 0.03, body: () => [[0, 0.01, 0.6], [0.01, 0.6, 0.72], [0.08, 0.92, 0.88], [0.3, 1.06, 1], [0.6, 0.98, 1.04], [0.8, 0.7, 1.02], [0.88, 0.24, 0.8], [0.94, 0.3, 1.05], [1, 0.42, 1.1], [0.98, 0.01, 0.6]] },
  cask: { soft: 0, body: () => [[0, 0.01, 0.5], [0, 0.8, 0.6], [0.07, 0.84, 0.95], [0.08, 0.87, 0.42], [0.14, 0.9, 0.42], [0.15, 0.89, 1], [0.38, 0.99, 1.04], [0.39, 1.02, 0.42], [0.45, 1.02, 0.42], [0.46, 1, 1], [0.6, 0.99, 1.02], [0.85, 0.89, 1], [0.86, 0.9, 0.42], [0.92, 0.87, 0.42], [0.93, 0.84, 1], [1, 0.8, 1.05], [0.97, 0.74, 0.5], [0.96, 0.01, 0.75]] },
  skin: { soft: 0.015, hide: true, body: () => [[0, 0.01, 0.6], [0.01, 0.5, 0.7], [0.08, 0.86, 0.85], [0.3, 1.04, 1], [0.55, 0.98, 1.06], [0.74, 0.78, 1.04], [0.86, 0.44, 0.95], [0.93, 0.2, 0.8], [0.95, 0.24, 1.1], [1, 0.22, 1], [0.99, 0.01, 0.5]] },
}); // prettier-ignore

function unknownLoad(of) {
  throw new TypeError(`back load: there is no "${of}", only: ${Object.keys(BACK_LOADS).join(', ')}`);
}

// A bale, drawn in under each of its cords.
function corded(cords) {
  const body = [[0, 0.01, 0.6], [0.01, 0.72, 0.7], [0.08, 0.96, 0.9]]; // prettier-ignore
  for (let k = 1; k <= cords; k++) {
    const up = k / (cords + 1);
    body.push([up - 0.07, 1.03, 1.02], [up, 0.94, 0.7], [up + 0.07, 1.03, 1.02]);
  }
  return [...body, [0.93, 0.95, 1.05], [1, 0.7, 1.08], [1.01, 0.01, 1.05]];
}

/**
 * What one of them is in full.
 *
 * @param {string} name A name of `CARRIED_OF_OLD`.
 * @param {object} [own] What is told of it.
 * @returns {object} Its numbers, those told over the usual ones.
 * @throws {TypeError} For a number it has not.
 */
export function carriedNumbers(name, own = {}) {
  const usual = CARRIED_OF_OLD_NUMBERS[name],
    unknown = Object.keys(own).find(key => !Object.hasOwn(usual, key));
  if (unknown) throw new TypeError(`${name}: there is no "${unknown}", only: ${Object.keys(usual).join(', ')}`);
  return { ...usual, ...own };
}

/** Each is given the builder, half the breadth of the shoulders, its colour, the eyes and its own numbers. */
export const CARRIED_OF_OLD = Object.freeze({
  /** A basket of rods, hanging from the left hand by its bow. */
  'hand basket'({ made, low, canvas }, sx, colour, _eyes, own) {
    const { wide, deep, high, narrows, full } = carriedNumbers('hand basket', own),
      [x, held] = heldAt(sx, -1, HANDLES_OF_OLD['hand basket']),
      top = held - 0.15,
      middle = x - Math.max(0, wide - 0.07), // so far out that it clears the leg
      at = (up, share, shade) => ring(top - high * (1 - up), [wide * share, deep * share], [0, 0], dim(colour, shade), HAND_L),
      sides = low ? 8 : WEAVE * 4;
    made.bone = HAND_L;
    made.tv = canvas;
    const rows = low ? 2 : 7,
      walls = Array.from({ length: rows + 1 }, (_, j) => at(j / rows, narrows + (1 - narrows) * (j / rows), j % 2 ? 0.82 : 1.04));
    loft(made, middle, 0, 0, [at(0, 0.01, 0.6), ...walls, at(1.03, 1.05, 1.1), at(1, 0.9, 0.5), at(0.8, 0.01, 0.4)], sides, {
      fold: (_v, a) => (low ? 1 : 1 + 0.025 * Math.cos(a * WEAVE * 2)),
    });
    if (full !== null && full !== undefined)
      loft(made, middle, 0, 0, [[0.86, 0.9, 0.8], [1.02, 0.7, 1.1], [1.12, 0.3, 1], [1.13, 0.01, 1]].map(([up, share, shade]) => ring(top - high * (1 - up), [wide * share, deep * share], [0, 0], dim(C(full), shade), HAND_L)), low ? 6 : 14, { fold: (_v, a) => 1 + 0.12 * Math.sin(a * 5 + 1) }); // prettier-ignore
    handle(made, {
      foot: [middle, top],
      hand: [x, held],
      half: deep * 0.9,
      thick: 2 * HANDLES_OF_OLD['hand basket'],
      colour: dim(colour, 0.8),
      low,
    });
    made.tv = 0;
    made.bone = 0;
  },
  /** A jug of clay or copper, in the left hand by its ear. */
  jug({ made, low }, sx, colour, _eyes, own) {
    const { wide, high, neck } = carriedNumbers('jug', own),
      [x, held] = heldAt(sx, -1, HANDLES_OF_OLD.jug),
      top = held + 0.03,
      at = ([up, share, shade]) => ring(top - high * (1 - up), [wide * share, wide * share], [0, wide * 1.35], dim(colour, shade), HAND_L);
    made.bone = HAND_L;
    loft(made, x, 0, 0, [[0, 0.01, 0.6], [0, 0.55, 0.7], [0.18, 0.92, 0.92], [0.4, 1, 1], [0.62, 0.8, 1.02], [0.8, neck, 1], [0.95, neck * 1.05, 1.03], [1, neck * 1.3, 1.1], [0.99, neck * 0.9, 0.4], [0.9, 0.01, 0.3]].map(at), low ? 8 : 22); // prettier-ignore
    stick(made, [x, top - high * 0.06, wide * (1.35 - neck)], [x, held, 0], 2 * HANDLES_OF_OLD.jug, dim(colour, 0.9));
    stick(made, [x, held, 0], [x, top - high * 0.5, wide * 0.4], 2 * HANDLES_OF_OLD.jug, dim(colour, 0.9));
    made.bone = 0;
  },
  /** A carpenter's or a caulker's mallet of wood in the right hand, its head forward. */
  mallet({ made, low }, sx, colour, _eyes, own) {
    const { long, head, thick, haft } = carriedNumbers('mallet', own),
      [x, held, z] = heldAt(sx, 1, HANDLES_OF_OLD.mallet),
      end = z + long * 0.72;
    made.bone = HAND_R;
    stick(made, [x, held, z - long * 0.28], [x, held, end], 2 * HANDLES_OF_OLD.mallet, C(haft));
    loft(
      made,
      x,
      0,
      end,
      [[-0.5, 0.01, 0.7], [-0.5, 0.92, 0.8], [-0.4, 1, 1], [0.4, 1, 1.04], [0.5, 0.92, 1.1], [0.5, 0.01, 1.1]].filter((_, i) => !low || i % 5 < 2).map(([up, share, shade]) =>
        ring(held + head * up, [(thick / 2) * share, (thick / 2) * share], [0, 0], dim(colour, shade), HAND_R),
      ),
      low ? 5 : 14,
    ); // prettier-ignore
    made.bone = 0;
  },
  /** A load on a porter's back: a leather saddle against it, and what he carries over that. */
  'back load'({ made, low, canvas, hide }, sx, colour, _eyes, own) {
    const { wide, deep, high, foot, cords, saddle, of } = carriedNumbers('back load', own),
      leather = C(saddle),
      back = -0.13, // where the saddle begins behind the middle of the body
      sides = low ? 8 : 26,
      kind = BACK_LOADS[of] ?? unknownLoad(of),
      square = (_v, a) => (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** -0.2,
      soft = (v, a) => 1 + kind.soft * Math.sin(a * 5 + v * 9),
      bale = (up, share, shade) => ring(foot + high * up, [wide * share, deep * share], [0, back - 0.08 - deep], dim(colour, shade));
    made.tv = hide;
    loft(made, 0, 0, 0, [[0, 0.01, 0.6], [0, 0.8, 0.7], [0.3, 1, 1], [1, 0.9, 1.05], [1.02, 0.01, 0.9]].map(([up, share, shade]) => ring(0.99 + 0.36 * up, [sx * 0.86 * share, 0.055 * share], [0, back - 0.05], dim(leather, shade))), sides, { fold: square }); // prettier-ignore
    for (const side of [-1, 1]) {
      const over = [side * sx * 0.55, 1.465, -0.02];
      stick(made, [side * sx * 0.6, 1.3, back - 0.02], over, 0.022, leather);
      stick(made, over, [side * sx * 0.62, 1.2, 0.125], 0.022, leather);
    }
    made.tv = kind.hide ? hide : canvas;
    loft(made, 0, 0, 0, kind.body(cords).map(row => bale(...row)), sides, { fold: 'soft' in kind ? soft : square }); // prettier-ignore
    made.tv = 0;
    if (low || !kind.corded) return;
    for (let k = 1; k <= cords; k++) {
      const up = foot + (high * k) / (cords + 1);
      loft(made, 0, 0, 0, [[-0.008, 0.95], [-0.008, 0.985], [0.008, 0.985], [0.008, 0.95]].map(([lift, share]) => ring(up + lift, [wide * share, deep * share], [0, back - 0.08 - deep], CORD)), sides, { fold: square }); // prettier-ignore
    }
  },
});
