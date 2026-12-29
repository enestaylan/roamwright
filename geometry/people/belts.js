/**
 * A belt with its buckle and the end that hangs from it, a sash wound round the waist, and a strap over one shoulder, laid over whatever is worn already.
 * @level part
 * @module
 */
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { layStrap } from './figure-straps.js';
import { addBeltCharms } from './trinkets.js';
import { BELT_AT } from './wardrobe.js';

/** A common belt: how broad and thick it is and how far its end hangs, metres, the colour of its buckle and how thick that one's bars are. */
const BELT = { wide: 0.045, thick: 0.005, buckle: 0x8a7a55, tongue: 0.1, bar: 0.0055 };
/** What the figure's material is told a strap is made of. */
const HIDE = garmentTag(0.3, KIND.leather);
/** And what a sash is: how broad and thick, in how many turns, how far its end hangs, and where that is, as a share of the way round from the front. */
const SASH = { wide: 0.1, thick: 0.009, turns: 4, end: 0.16, side: 0.14 },
  WOVEN = garmentTag(0.3, KIND.wool);
const SHAPES = plainUnitShapes(),
  STRAP = { wide: 0.05, thick: 0.005, at: 1.24, tilt: [0.74, 0.67] };

/**
 * The buckle on a belt, and the end of it passed through and hanging.
 *
 * @param {object} body The builder it is written into.
 * @param {{ at: number[], out: number[] }} front Where the belt's line passes the middle before, and the way out there.
 * @param {object} worn
 * @param {number | null} worn.colour The belt's own.
 * @param {number} [worn.wide] How broad it is, `thick` how thick, and `bar` how thick the buckle's bars are, metres.
 * @param {number} [worn.buckle] The metal's colour; 0 for none.
 * @param {number} [worn.tongue] How far its end hangs, metres; 0 for none.
 */
function addBuckle(
  body,
  { at: front, out },
  { colour, wide = BELT.wide, thick = BELT.thick, buckle = BELT.buckle, tongue = BELT.tongue, bar = BELT.bar },
) {
  if (!buckle) return;
  const metal = C(buckle),
    lean = Math.atan2(-out[1], out[2]),
    place = (x, y, z, sx, sy, sz, turned = 0) => {
      body.add(SHAPES.box, metal, TRS(front[0] + x, front[1] + y - sy / 2, front[2] + thick + z, sx, sy, sz, turned, lean, 0));
    };
  body.tv = garmentTag(1, KIND.plate);
  body.tags?.set(metal, body.tv);
  const half = wide * 0.62;
  for (const side of [-1, 1]) place(side * half * 0.85, 0, 0.002, bar, wide * 1.24, bar);
  for (const side of [-1, 1]) place(0, side * half, 0.002, half * 1.8, bar, bar);
  place(half * 0.1, 0, 0.0045, half * 1.7, bar * 0.8, bar * 0.8);
  if (tongue) {
    const hide = C(colour).map(c => c * 0.9);
    body.tv = HIDE;
    body.tags?.set(hide, HIDE);
    body.add(
      SHAPES.box,
      hide,
      TRS(front[0] - half * 1.5, front[1] - tongue * 0.86, front[2] + thick + 0.004, wide * 0.72, tongue, 0.004, -0.12, lean * 0.4, 0.1),
    );
  }
  body.tv = 0;
}

/**
 * Lays a belt round someone, over all that is worn so far.
 *
 * @param {object} on What a garment's `lay` is told (dressing.js).
 * @param {object} on.body The builder.
 * @param {object} on.wearer Whom it is laid round (garment-sew.js, createWearer).
 * @param {object} on.clothing Its numbers and colours; `charms` hangs beads and teeth from it.
 * @param {boolean} on.far In few pieces, and without its buckle.
 * @returns {object[]} Its line (figure-straps.js, layStrap).
 */
function layBelt({ body, wearer, clothing, far }) {
  const { at = BELT_AT - 0.005, wide = BELT.wide, thick = BELT.thick, colour, low = 0 } = clothing,
    line = layStrap(body, wearer, { at: [0, at, 0], tilt: [0, 1, low], wide, thick, colour: C(colour), tag: HIDE }, far);
  if (far || !line.length) return line;
  if (clothing.charms) addBeltCharms(body, line);
  addBuckle(body, line[0], clothing);
  return line;
}

/**
 * Winds a sash round someone's waist, over all that is worn so far: cloth in several turns, its end hanging at the left hip.
 *
 * @param {object} on What a garment's `lay` is told (dressing.js).
 * @param {object} on.body The builder.
 * @param {object} on.wearer Whom it is wound round (garment-sew.js, createWearer).
 * @param {object[]} [on.upon] What is worn so far: it is drawn tight on that very cloth.
 * @param {object} on.clothing Its numbers and colour: `wide` over all its `turns`, `thick`, and how far its `end` hangs, metres; 0 for tucked in.
 *   What it girds is `belted` as broadly, or the loose cloth over and under it holds it off like a hoop.
 * @param {boolean} on.far In few pieces, in one turn, and without its end.
 * @returns {object[]} Its line (figure-straps.js, layStrap).
 */
function laySash({ body, wearer, clothing, upon, far }) {
  const { at = BELT_AT - 0.005, wide = SASH.wide, thick = SASH.thick, turns = SASH.turns, end = SASH.end, colour } = clothing,
    dye = C(colour),
    line = layStrap(
      body,
      wearer,
      { ...{ at: [0, at, 0], tilt: [0, 1, 0], wide, thick, turns: far ? 1 : turns, colour: dye, tag: WOVEN, upon } },
      far,
    );
  if (far || !end || !line.length) return line;
  const { at: hip, out } = line[Math.round(line.length * SASH.side)],
    turned = Math.atan2(out[0], out[2]);
  body.tv = WOVEN;
  for (const [aside, long, lean] of [
    [-0.016, 1, 0.05],
    [0.014, 0.78, -0.07],
  ])
    // prettier-ignore
    body.add(
      SHAPES.box,
      dye.map(part => part * 0.92),
      TRS(
        ...[hip[0] + out[0] * thick * 1.2 + Math.cos(turned) * aside, hip[1] - end * long, hip[2] + out[2] * thick * 1.2 - Math.sin(turned) * aside],
        ...[wide * 0.42, end * long, 0.006, lean, turned, 0],
      ),
    );
  body.tv = 0;
  return line;
}

/**
 * Lays a strap from one shoulder to the other hip, before and behind.
 *
 * @param {object} on What a garment's `lay` is told (dressing.js).
 * @param {object} on.body The builder.
 * @param {object} on.wearer Whom it is laid round (garment-sew.js, createWearer).
 * @param {object} on.clothing Its numbers and colour; `from` 1 or -1 says over which shoulder.
 * @param {boolean} on.far In few pieces.
 */
function layBaldric({ body, wearer, clothing, far }) {
  const { from = 1, colour, wide = STRAP.wide, thick = STRAP.thick } = clothing,
    [across, up] = STRAP.tilt;
  layStrap(
    body,
    wearer,
    { at: [0.015 * from, STRAP.at, 0], tilt: [across * -from, up, 0], wide, thick, colour: C(colour), tag: HIDE },
    far,
  );
}

export { BELT, HIDE, addBuckle, layBaldric, layBelt, laySash };
