/**
 * What people of today have about them beside their clothes: what is in their hands, a phone, and what is on their heads (headwear-today.js), for the figures of a
 * crowd (`crowd-today.js`) as parts that `crowdArrays` welds to a body.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { GB } from '../builder/builder.js';
import { CROWD_DYE } from './crowd-weld.js';
import { loft } from './figure-sculpt.js';
import { HANGS, KIND, garmentTag } from '../bodies/garment-tags.js';
import { COSTUME_HEADS } from './costume-heads.js';
import { HEADWEAR } from './headwear-today.js';
import { HELD_TODAY } from './held-things-today.js';
import { C, plainUnitShapes, stick, TRS } from '../builder/primitives.js';
import { SHOULDERS } from '../bodies/figure-bones.js';
import { CRADLED, EARED, heldAt, sidesOf } from '../../motion/people/hand-grasp.js';

const HAND_L = 13,
  HAND_R = 14,
  BLACK = C(0x17181a),
  STEEL = C(0x9a9da0);
const SHOPPING = { top: 0.6, wide: 0.13, deep: 0.05 }; // a shop's bag: how high its mouth hangs, half its breadth and its depth, metres
/** Half the thickness of what a hand closes on to carry a shop's bag and a case, metres. */
const HANDLES = Object.freeze({ shopping: 0.004, briefcase: 0.0065 });

// A telephone as it lies in the right hand (hand-grasp.js: `lies`), its edges rounded: a middle, and a little less of it before and behind.
function telephone({ made, shapes }, sx, lies, colour, glass) {
  const { at, size } = lies,
    // the hand's frame has u inward from the arm's middle, and the figure's x runs outward
    [through, across, along] = sidesOf(lies).map(([u, v, z]) => new THREE.Vector3(-u, v, z)),
    into = new THREE.Matrix4().makeBasis(through, across, along).setPosition(sx - at[0], SHOULDERS + at[1], at[2]),
    // (a unit box stands on its origin)
    part = (tint, [thick, wide, long], out = 0) =>
      made.add(shapes.box, tint, into.clone().multiply(TRS(out, -wide / 2, 0, thick, wide, long))),
    [thick, wide, long] = size;
  made.bone = HAND_R;
  part(colour, [thick * 0.6, wide, long]);
  part(colour, [thick, wide - 0.003, long - 0.003]);
  part(glass, [0.0008, wide - 0.006, long - 0.008], thick / 2 + 0.0002);
  made.bone = 0;
}
const ring = (y, rx, rz, cx, cz, shade, bone = 0) => [y, rx, rz, cx, cz, shade, bone];

// A handle: up from a bag's mouth to either side of the hand, through it and down again.
function loop(made, [x0, y0], [x1, y1], half, thick, colour, low) {
  const steps = low ? 2 : 8,
    at = i => {
      const a = (Math.PI * i) / steps;
      return [x0 + (x1 - x0) * Math.sin(a) ** 0.7, y0 + (y1 - y0) * Math.sin(a) ** 0.7, Math.cos(a) * half];
    };
  for (let i = 0; i < steps; i++) stick(made, at(i), at(i + 1), thick, colour);
}

// Each is given the builder, half the breadth of the shoulders, its colour and where the eyes are.
const THINGS = {
  ...HEADWEAR,
  ...COSTUME_HEADS,
  ...HELD_TODAY,
  /** A paper or cloth bag from a shop, hanging from the left hand by two loops. */
  shopping({ made, shapes, low, canvas }, sx, colour) {
    const [x, held] = heldAt(sx, -1, HANDLES.shopping),
      { top, wide, deep } = SHOPPING;
    made.bone = HAND_L;
    made.tv = canvas;
    // four sides that narrow a little to the foot, and the dark of its mouth
    loft(
      made,
      x,
      0,
      0,
      [
        ring(top - 0.3, 0.001, 0.001, 0, 0, dim(colour, 0.6), HAND_L),
        ring(top - 0.3, deep * 0.94, wide * 0.94, 0, 0, dim(colour, 0.8), HAND_L),
        ring(top - 0.15, deep, wide * 0.97, 0, 0, colour, HAND_L),
        ring(top, deep * 0.72, wide, 0, 0, colour, HAND_L),
        ring(top - 0.012, deep * 0.6, wide * 0.94, 0, 0, dim(colour, 0.4), HAND_L),
        ring(top - 0.02, 0.001, 0.001, 0, 0, dim(colour, 0.25), HAND_L),
      ],
      low ? 8 : 24,
      { fold: (_v, a) => (Math.abs(Math.cos(a)) ** 8 + Math.abs(Math.sin(a)) ** 8) ** -0.125 },
    );
    made.tv = 0;
    if (!low) made.add(shapes.box, dim(colour, 0.55), TRS(x - deep, top - 0.17, 0, 0.004, 0.07, 0.11));
    for (const out of [-1, 1])
      loop(made, [x + out * deep * 0.66, top - 0.01], [x, held], wide * 0.5, 2 * HANDLES.shopping, dim(colour, 0.5), low);
    made.bone = 0;
  },
  /** A flat case for papers, in the left hand. */
  briefcase({ made, shapes, low, hide }, sx, colour) {
    const [x, held] = heldAt(sx, -1, HANDLES.briefcase);
    made.bone = HAND_L;
    made.tv = hide;
    made.add(shapes.box, colour, TRS(x, 0.375, 0, 0.075, 0.28, 0.38));
    made.add(shapes.box, dim(colour, 0.7), TRS(x - 0.001, 0.545, 0, 0.081, 0.1, 0.384));
    if (!low) for (const z of [-0.11, 0.11]) made.add(shapes.box, STEEL, TRS(x - 0.041, 0.55, z, 0.004, 0.03, 0.024));
    loop(made, [x, 0.655], [x, held], 0.065, 2 * HANDLES.briefcase, dim(colour, 0.6), low);
    made.tv = 0;
    made.bone = 0;
  },
  /** A telephone lying in the right hand, its face lit. */
  phone(kit, sx) {
    telephone(kit, sx, CRADLED, BLACK, C(0xbfd4e6));
  },
  /** A telephone in the right hand of one who speaks into it, its face dark. */
  'phone at the ear'(kit, sx, colour) {
    telephone(kit, sx, EARED, colour, BLACK);
  },
};

export { HANDLES };
/** The names of what people of today may carry or wear beside their clothes. */
export const CARRIED_TODAY = Object.freeze(Object.keys(THINGS));

/**
 * Builds what one of a crowd has about them.
 *
 * @param {Array<[string, number, object?]>} things What: the names (`CARRIED_TODAY`), each with its colour as 0xrrggbb; the crowd's marker colour
 *   `CROWD_DYE` takes the colour of the one who has it. A third says more of it, where it comes in many forms (`costume-heads.js`).
 * @param {number} sx Half the breadth of the shoulders, metres.
 * @param {number} [low=0] Above 0 for the plainer forms of those farther off.
 * @param {number[]} [eyes] Where the eye on the side x > 0 is, for what is worn before it.
 * @returns {object | null} Parts as `GB.parts(true)` gives them, for `crowdArrays`, or null for nothing.
 */
export function carriedToday(things, sx, low = 0, eyes) {
  if (!things.length) return null;
  const made = new GB();
  made.sk = [];
  made.sk2 = [];
  made.skw = [];
  const tag = (crease, kind) => (low ? 0 : garmentTag(crease, kind)),
    kit = {
      made,
      low,
      shapes: plainUnitShapes(),
      canvas: tag(HANGS, KIND.linen),
      cloth: tag(0.1, KIND.linen),
      wool: tag(0.1, KIND.wool),
      knit: tag(0.1, KIND.knit),
      hide: tag(0.2, KIND.leather),
    };
  if (!low) made.tg = [];
  for (const [name, colour = CROWD_DYE, own] of things) {
    const make = THINGS[name];
    if (!make) throw new RangeError(`Unknown thing to carry "${name}". Expected one of: ${CARRIED_TODAY.join(', ')}`);
    make(kit, sx, C(colour), eyes, own);
  }
  return made.parts(true);
}
