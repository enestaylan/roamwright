/**
 * Doors of a school, an office, a shop or a flat: a leaf with its panes, its grille, its handle and its closer, and the case it hangs in. The leaf is a
 * part by itself, so that whatever swings or slides doors moves it, and it looks as it should from both its sides.
 *
 * Every leaf keeps to one contract: its hinge stands along y at its joint, it reaches out along +x (along -x with `hand: -1`), and its face looks to +z.
 * To open it, turn its joint about y; to slide it, move the joint along x.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { doorCase, hungLeaf } from 'roamwright/geometry/props/hung-doors.js';
 *
 * const into = new GeometryBuilder(),
 *   { leaves } = doorCase(into, { wide: 1.8, high: 2.3, leaves: 2, color: 0x222427 }); // each joint says how wide, how high, and which hand
 * for (const fits of leaves) hungLeaf(into, { at: fits.at, fits, panes: [1, 1], handle: 'pull', color: 0x222427, open: 0.6 });
 * hungLeaf(into, { wide: 1, handle: 'bow', grip: 1.1, metal: 0x514236 }); // a short arched pull on each face
 * ```
 *
 * @level part
 * @need a door of today: flush, panelled or glazed, one leaf or two, with its case, handle and closer
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, standing, within } from './craft.js';
import { metalBench, STEEL } from './sheet-metal.js';
import { frettedScreen } from './star-work.js';
import { timber } from './timber.js';
import { bentRod, turnedAt } from './turned.js';

const OAK = 0x7a5534,
  PLAY = 0.004, // metres free round a leaf
  GLASS = 0xc4d2d0,
  PANE = 0.008,
  SCRATCHES = 9, // on one face of a plate at the foot
  HANDLES = ['lever', 'pull', 'bow', 'push', 'knob', 'none'];

// What a leaf is told of its make.
const LEAF = {
  thick: [0.042, 0.008, 0.3, 'm'],
  panes: [null], // `[across, up]`: fields between stiles and rails; none for a flush leaf
  blind: [[]], // rows of opaque infill in a glazed leaf, counted from the foot as on glazedFront
  board: [null], // their colour, otherwise that of the frame
  fill: ['glass'], // of those fields: or 'panel'
  fret: [null], // applied lattice on both faces of a panel
  bracing: [null], // crossed straps on each face of a ribbed field
  straps: [0, 0, 0.9], // length of each hinge strap as a share of the leaf
  stile: [0.09, 0.01, 0.6, 'm'], // the frame round them
  foot: [0.18, 0.01, 1.5, 'm'], // the rail at its foot
  bar: [0.03, 0.004, 0.3, 'm'], // between two fields
  peep: [null], // of a flush leaf: `[wide, high, middle]` metres, a small pane and how high its middle is
  grille: [0, 0, 1.2, 'm'], // slats at the foot of a flush leaf, so high
  kick: [0, 0, 1, 'm'], // a metal plate at the foot, so high
  handle: ['lever'], // or 'pull', a long bar, 'bow', a short arched pull, 'push', a bar across, 'knob', 'none'
  grip: [1.02, 0.2, 2, 'm'], // how high the hand finds it
  closer: [false],
  of: ['wood'],
  color: [OAK],
  metal: [STEEL],
  glass: [GLASS],
  coat: [null], // colour of solar control glass, or null for clear panes
};

// Boxes of one stuff between two corners given in any order, turned over for a leaf hung at its other side.
function handed(builder, own, color, hand) {
  const { casing } = metalBench(builder, own, color);
  return (x0, x1, y0, y1, z0, z1, more) => {
    const [a, b] = [x0 * hand, x1 * hand];
    if (x1 - x0 > 1e-4 && y1 - y0 > 1e-4) casing([Math.min(a, b), y0, z0], [Math.max(a, b), y1, z1], more);
  };
}

// The fields of a framed leaf, `[x0, x1, y0, y1]`.
function fieldsOf([across, up], { wide, high, stile, foot, bar }) {
  const w = (wide - stile * 2 - bar * (across - 1)) / across,
    h = (high - stile - foot - bar * (up - 1)) / up,
    fields = [];
  for (let k = 0; k < up; k++)
    for (let i = 0; i < across; i++) {
      const [x, y] = [stile + i * (w + bar), foot + k * (h + bar)];
      fields.push([x, x + w, y, y + h]);
    }
  return fields;
}

// The frame laps the panel slightly. Its bars stand proud of the field but stay within the stiles.
function ornament(builder, [x0, x1, y0, y1], { fret, color, detail }, hand, z) {
  const wide = x1 - x0,
    high = y1 - y0;
  if (Math.min(wide, high) < 0.1) throw new RangeError('A fretted door needs panels at least 0.1 m across and high');
  const thick = Math.max(0.002, Math.min(0.012, z * 0.4)),
    frame = Math.max(0.005, Math.min(0.028, z * 0.9));
  for (const side of [-1, 1]) {
    const at = standing((hand * (x0 + x1)) / 2, y0, side * (z * 0.35 + thick * 0.45), 0);
    frettedScreen(builder, {
      at,
      wide,
      high,
      frame,
      foot: 0,
      thick,
      detail,
      wood: fret.wood ?? color,
      pattern: fret.pattern ?? 'star',
      each: fret.each ?? 0.3,
      broad: fret.broad ?? 0.014,
    });
  }
}

// Lay both straps in the rebate, one above the other where they cross. Keep them within the moving leaf's depth.
function braceField(builder, [x0, x1, y0, y1], own, hand, z) {
  const { broad = 0.085, pitch = 0.09, color = own.color } = own.bracing,
    { plate } = metalBench(builder, own, color),
    count = Math.floor((y1 - y0) / pitch);
  if (!(broad > 0 && broad <= Math.min(x1 - x0, y1 - y0) && pitch >= 0.01)) throw new RangeError('Invalid door brace width or rib pitch');
  for (const face of [-1, 1]) {
    const point = (x, y, depth) => [hand * x, y, face * depth * z];
    if (!own.detail)
      for (let i = 1; i < count; i++) {
        const y = y0 + (i * (y1 - y0)) / count;
        plate(point(x0, y, 0.4), point(x1, y, 0.4), pitch * 0.12, z * 0.14, { across: [0, 1, 0], tone: 0.86, ease: 0 });
      }
    plate(point(x0, y0, 0.57), point(x1, y1, 0.57), broad, z * 0.24, { across: [1, 0, 0] });
    plate(point(x0, y1, 0.8), point(x1, y0, 0.8), broad, z * 0.24, { across: [1, 0, 0] });
  }
}

/** One leaf of a door. Joints: `body`, the footprint as the leaf turns, `latch`, its free edge at the height of the hand, and `handles`, one on each face.
 * For a ribbed loading door with crossed straps, use
 * `hungLeaf(into, { of: 'iron', panes: [1, 1], fill: 'panel', bracing: { broad: 0.08, pitch: 0.1, color: 0xdadada } })`.
 * Each field gets a brace of width `broad` and horizontal ribs spaced about `pitch` metres apart.
 * Use `hungLeaf(into, { panes: [1, 2], blind: [0], board: 0xbcc2c3 })` for a solid lower row under a clear light.
 */
export const hungLeaf = definePart(
  'hungLeaf',
  {
    wide: [null, 0.2, 6, 'm'],
    high: [null, 0.3, 8, 'm'],
    hand: [null, -1, 1], // 1 where it reaches out along +x from its hinge, -1 along -x
    open: [0, -3.1, 3.1, 'radians'], // how far it stands open towards +z
    ...LEAF,
  },
  (into, own) => {
    const { fits, thick, panes, fill, stile, foot, bar, peep, grille, kick, handle, grip, closer, of, color, metal, glass, open, detail } =
        own,
      hand = (own.hand ?? fits?.hand ?? 1) < 0 ? -1 : 1,
      wide = own.wide ?? fits?.wide ?? 0.9,
      high = own.high ?? fits?.high ?? 2.1,
      z = thick / 2,
      hung = standAt(own, [0, 0, 0], undefined, undefined, { turn: -open * hand }),
      placed = { ...own, at: hung.at },
      clear = [];
    if (!HANDLES.includes(handle)) throw new Error(`hungLeaf has no handle "${handle}". It is one of ${HANDLES.join(', ')}.`);
    if (own.fret && (!panes || fill !== 'panel')) throw new TypeError('A fretted door needs panes with panel fill');
    if (own.bracing && (!panes || fill !== 'panel' || own.fret)) throw new TypeError('A braced door needs plain panel fill');
    within(into, of, placed, builder => {
      const put = handed(builder, own, color, hand);
      if (panes) {
        put(0, stile, 0, high, -z, z);
        put(wide - stile, wide, 0, high, -z, z);
        put(stile, wide - stile, 0, foot, -z, z);
        put(stile, wide - stile, high - stile, high, -z, z);
        const fields = fieldsOf(panes, { wide, high, stile, foot, bar });
        for (let i = 1; i < panes[0]; i++) put(fields[i][0] - bar, fields[i][0], foot, high - stile, -z * 0.8, z * 0.8);
        for (let k = 1; k < panes[1]; k++) {
          const y = fields[k * panes[0]][2];
          for (const [x0, x1] of fields.slice(0, panes[0])) put(x0, x1, y - bar, y, -z * 0.8, z * 0.8);
        }
        if (fill === 'glass' && !own.blind.length) clear.push(...fields);
        else if (fill === 'glass') {
          // A screened shop door carries its lower panels with it as it slides or swings.
          const panel = own.board === null ? put : handed(builder, own, own.board, hand);
          for (const [i, field] of fields.entries()) {
            if (own.blind.includes(Math.floor(i / panes[0]))) panel(...field, -z * 0.35, z * 0.35);
            else clear.push(field);
          }
        } else
          for (const [x0, x1, y0, y1] of fields) {
            put(x0, x1, y0, y1, -z * 0.35, z * 0.35, { tone: 0.94 });
            if (own.bracing) {
              braceField(builder, [x0, x1, y0, y1], own, hand, z);
              continue;
            }
            if (own.fret) {
              ornament(builder, [x0, x1, y0, y1], own, hand, z);
              continue;
            }
            const rise = Math.min(0.05, (x1 - x0) * 0.2, (y1 - y0) * 0.2);
            if (!detail) put(x0 + rise, x1 - rise, y0 + rise, y1 - rise, -z * 0.65, z * 0.65); // raised in its middle
          }
        return;
      }
      const slats = grille ? [wide * 0.2, wide * 0.8, 0.14, 0.14 + grille] : null,
        eye = peep ? [(wide - peep[0]) / 2, (wide + peep[0]) / 2, peep[2] - peep[1] / 2, peep[2] + peep[1] / 2] : null;
      // A pane crossing a leaf edge reverses a strip of timber into the glass.
      if (eye && !(eye[0] > 0 && eye[0] < eye[1] && eye[2] > (slats?.[3] ?? 0) && eye[2] < eye[3] && eye[3] < high))
        throw new RangeError('A small pane must fit inside the fitted leaf and above its grille');
      if (!slats && !eye) return void put(0, wide, 0, high, -z, z);
      // one sheet with openings in it: whole across between them, from the foot up, and beside each, with no edge and no other tone where two pieces meet
      const sheet = (x0, x1, y0, y1) => {
        const x = ((x0 + x1) / 2) * hand;
        timber(builder, [x, y0, 0], [x, y1, 0], { wide: x1 - x0, thick, ease: 0, end: 1, step: Infinity }, C(color));
      };
      let from = 0;
      for (const [x0, x1, y0, y1] of [slats, eye].filter(Boolean)) {
        sheet(0, wide, from, y0);
        sheet(0, x0, y0, y1);
        sheet(x1, wide, y0, y1);
        from = y1;
      }
      sheet(0, wide, from, high);
      if (slats) {
        const count = detail ? 1 : Math.max(2, Math.round(grille / 0.035)),
          each = grille / count;
        for (let i = 0; i < count; i++)
          put(slats[0], slats[1], slats[2] + i * each + (detail ? 0 : each * 0.14), slats[2] + (i + 1) * each - (detail ? 0 : each * 0.14), -z * 0.7, z * 0.7, { tone: 0.8 }); // prettier-ignore
      }
      if (eye) clear.push(eye);
    });
    if (clear.length)
      within(into, own.coat === null ? 'clear' : 'tinted', placed, builder => {
        const put = handed(builder, { ...own, detail: 2 }, own.coat ?? glass, hand);
        for (const [x0, x1, y0, y1] of clear) put(x0, x1, y0, y1, -PANE / 2, PANE / 2);
      });
    const gripX = wide - (panes ? stile / 2 : 0.065);
    within(into, 'iron', placed, builder => {
      const put = handed(builder, own, metal, hand);
      if (own.straps) {
        const long = wide * own.straps,
          breadth = Math.min(0.08, high * 0.06, (panes ? Math.min(foot, stile) : 0.18) * 0.6);
        for (const y of [panes ? foot / 2 : high * 0.1, high - (panes ? stile / 2 : high * 0.1)]) {
          for (const side of [-1, 1]) {
            const face = side * z;
            put(0, long, y - breadth / 2, y + breadth / 2, face - 0.005, face + 0.005);
            if (!detail)
              for (const share of [0.08, 0.5, 0.92]) {
                const x = share * long,
                  r = Math.min(0.009, breadth / 5, long * 0.05);
                put(x - r, x + r, y - r, y + r, face - 0.009, face + 0.009, { tone: 1.4 });
              }
          }
          turnedAt(
            builder,
            [0, y, z],
            [
              [0, -breadth],
              [0.018, -breadth],
              [0.018, breadth],
              [0, breadth],
            ],
            { sides: 12 },
            C(metal),
          );
        }
      }
      if (kick) for (const face of [-1, 1]) kickPlate(put, { face, z, wide, kick, detail, seed: own.seed });
      if (detail < 2) {
        const solid = panes ? stile : peep || grille ? 0 : wide;
        for (const face of [-1, 1])
          furnishFace(builder, put, { face, z, gripX, grip, handle, wide, high, solid, hand, detail, shade: C(metal) });
      }
      if (closer && detail < 2) {
        put(0.1, 0.36, high - 0.075, high - 0.015, z, z + 0.05);
        const arm = [[0.23 * hand, high - 0.01, z + 0.03], [0.44 * hand, high - 0.004, z + 0.1], [0.12 * hand, high + 0.02, z + 0.03]]; // prettier-ignore
        if (!detail) bentRod(builder, arm, { thick: 0.012, wide: 0.02, across: [0, 0, 1], sides: 4 }, C(metal));
      }
    });
    return {
      body: standAt(placed, [(wide * hand) / 2, 0, 0], wide, thick, { high }),
      latch: standAt(placed, [wide * hand, grip, 0]),
      handles: [1, -1].map(face => standAt(placed, [gripX * hand, grip, face * (z + 0.05)])),
    };
  },
);

function onFace(put, face, z) {
  return (x0, x1, y0, y1, out, more) => put(x0, x1, y0, y1, face > 0 ? z : -z - out, face > 0 ? z + out : -z, more);
}

// The back of a tall plate shows through the glass above the bottom rail.
// The backs of its scuffs only meet metal, even where the leaf is glazed.
function kickPlate(put, { face, z, wide, kick, detail, seed }) {
  const plate = onFace(put, face, z);
  plate(0.02, wide - 0.02, 0.02, kick, 0.0015);
  if (detail) return;
  const chance = mulberry32((seed ^ 0x3c1b) + face),
    against = [[0, 0, -face]],
    marks = [];
  for (let i = 0; i < SCRATCHES; i++) {
    const long = Math.min(0.04 + 0.16 * chance(), wide - 0.1),
      left = 0.04 + (wide - 0.1 - long) * chance(),
      right = left + long,
      bottom = Math.max(0.021, kick * (0.12 + 0.7 * chance())),
      rise = 0.002 + 0.003 * chance();
    // Two scuffs cannot share the same patch of steel. Move the later mark just past the earlier one.
    let low = bottom;
    for (const mark of marks)
      if (left < mark.right && right > mark.left && low < mark.top && low + rise > mark.bottom) low = mark.top + 0.001;
    if (low + rise > kick - 0.001) continue;
    marks.push({ left, right, bottom: low, top: low + rise });
    marks.sort((a, b) => a.bottom - b.bottom);
    plate(left, right, low, low + rise, 0.002, { tone: i % 3 ? 0.62 : 1.3, against });
  }
}

// The handle on one face of a leaf.
function furnishFace(builder, put, { face, z, gripX, grip, handle, wide, high, solid, hand, detail, shade }) {
  const out = face * (z + 0.05),
    sides = detail ? 5 : 8,
    plate = onFace(put, face, z),
    laid = (x0, x1, y0, y1, depth) => {
      const supported = x0 >= wide - solid && x1 <= wide && y0 >= 0 && y1 <= high;
      plate(x0, x1, y0, y1, depth, supported ? { against: [[0, 0, -face]] } : undefined);
    };
  if (handle === 'lever') {
    // Start the shaft inside its plate, leaving the cap at the free end of the lever.
    const depth = 0.006;
    laid(gripX - 0.02, gripX + 0.02, grip - 0.11, grip + 0.06, depth);
    bentRod(builder, [[gripX * hand, grip, face * (z + depth / 2)], [gripX * hand, grip, out], [(gripX - 0.02) * hand, grip, out + face * 0.004], [(gripX - 0.13) * hand, grip, out]], { thick: 0.018, across: [0, 1, 0], sides }, shade); // prettier-ignore
  } else if (handle === 'bow') {
    // An elliptical pull returns into its plate at both ends. The crown meets the same hand joint as the straight bar.
    const segments = detail ? 6 : 12,
      half = 0.155,
      path = [];
    laid(gripX - 0.024, gripX + 0.024, grip - half - 0.02, grip + half + 0.02, 0.007);
    for (let i = 0; i <= segments; i++) {
      const angle = (Math.PI * i) / segments;
      path.push([gripX * hand, grip - half * Math.cos(angle), face * z + (out - face * z) * Math.sin(angle)]);
    }
    bentRod(builder, path, { thick: 0.026, sides, sunk: true }, shade);
  } else if (handle === 'pull') {
    const [low, high] = [grip - 0.3, grip + 0.3];
    bentRod(builder, [[gripX * hand, low, out], [gripX * hand, high, out]], { thick: 0.028, sides }, shade); // prettier-ignore
    for (const y of [low + 0.08, high - 0.08]) bentRod(builder, [[gripX * hand, y, face * z], [gripX * hand, y, out]], { thick: 0.016, sides: 5, sunk: true }, shade); // prettier-ignore
  } else if (handle === 'push') {
    const [from, to] = [0.09, wide - 0.09];
    bentRod(builder, [[from * hand, grip, out], [to * hand, grip, out]], { thick: 0.032, across: [0, 1, 0], sides }, shade); // prettier-ignore
    for (const x of [from + 0.02, to - 0.02]) laid(x - 0.02, x + 0.02, grip - 0.045, grip + 0.045, 0.05);
  } else if (handle === 'knob') {
    const ahead = new Matrix4().makeRotationX((face * Math.PI) / 2).setPosition(gripX * hand, grip, face * z);
    turnedAt(builder, ahead, [[0.028, 0], [0.026, 0.005], [0.011, 0.008], [0.011, 0.026], [0.026, 0.036], [0.028, 0.05], [0.018, 0.06], [0, 0.062]], { sides: detail ? 6 : 12 }, shade); // prettier-ignore
  }
}

/**
 * Where the leaves of a doorway hang: in pairs at its two sides, or one at the side it is told.
 *
 * @param {{ at?: Matrix4, bone?: number }} own What the part was told that has the doorway in it.
 * @param {number[]} place The middle of the doorway's foot in that part's frame, `[x, y, z]` metres.
 * @param {object} way
 * @param {number} way.wide Metres between its jambs.
 * @param {number} way.high Metres from its foot to its head.
 * @param {number} way.leaves How many, 0 for none.
 * @param {number} [way.hand=1] Of a single leaf: 1 hung at its left as one looks at its +z face, -1 at its right.
 * @returns {(import('../builder/assemble.js').Joint & { high: number, hand: number })[]} The joints for `hungLeaf`, from left to right.
 */
export function leavesIn(own, [x, y, z], { wide, high, leaves, hand = 1 }) {
  const each = leaves ? wide / leaves : 0;
  return Array.from({ length: leaves }, (_, i) => {
    const side = leaves === 1 ? (hand < 0 ? -1 : 1) : i % 2 ? -1 : 1, // of each pair the first hangs at its left, the second at its right
      edge = x - wide / 2 + (side > 0 ? i : i + 1) * each;
    return { ...standAt(own, [edge + side * PLAY, y + PLAY, z], each - PLAY * 2, undefined, { high: high - PLAY * 2 }), hand: side };
  });
}

/**
 * The case a door hangs in: its jambs and head, as deep as the wall, with a stop the leaf falls against and a threshold; a light of glass over it where it
 * is told. Its joint is on the floor in the middle of the opening, in the wall's middle. Joints: `leaves`, where each hangs, with its breadth, its height and its
 * `hand`; `over`, the top of the case.
 */
export const doorCase = definePart(
  'doorCase',
  {
    wide: [1, 0.3, 12, 'm'], // the opening in the wall
    high: [2.15, 0.5, 10, 'm'],
    deep: [0.2, 0.02, 3, 'm'], // the wall's thickness
    leaves: [1, 0, 8], // hung in pairs at the two sides; 0 for a doorway with none
    hand: [1, -1, 1], // of a single leaf
    jamb: [0.05, 0.01, 0.5, 'm'],
    trim: [0.06, 0, 0.5, 'm'], // how far a board round it lies over the wall, on both sides
    light: [0, 0, 4, 'm'], // the height of the glass over the leaves
    threshold: [0.012, 0, 0.2, 'm'],
    face: [0, -1, 1], // where in the wall's depth the leaves hang: 1 at its +z face
    of: ['wood'],
    color: [OAK],
    metal: [STEEL],
    glass: [GLASS],
  },
  (into, own) => {
    const { wide, high, deep, leaves, hand, jamb, trim, light, threshold, face, of, color, metal, glass } = own,
      x = wide / 2,
      z = deep / 2,
      top = high - jamb - (light ? light + jamb : 0),
      inner = wide - jamb * 2,
      line = face * Math.max(0, z - 0.03);
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (const s of [-1, 1]) casing([s > 0 ? x - jamb : -x, 0, -z], [s > 0 ? x : -x + jamb, high, z]);
      casing([-x + jamb, high - jamb, -z], [x - jamb, high, z]);
      if (light) casing([-x + jamb, top, -z * 0.8], [x - jamb, top + jamb, z * 0.8]);
      if (trim)
        for (const s of [-1, 1]) {
          const [near, far] = s > 0 ? [z, z + 0.012] : [-z - 0.012, -z];
          for (const side of [-1, 1])
            casing([side > 0 ? x - 0.008 : -x - trim, 0, near], [side > 0 ? x + trim : -x + 0.008, high + trim, far]);
          casing([-x + 0.008, high - 0.008, near], [x - 0.008, high + trim, far]);
        }
    });
    if (threshold)
      within(into, 'iron', own, builder =>
        metalBench(builder, own, metal).casing([-x + jamb, 0, line - 0.05], [x - jamb, threshold, line + 0.05]),
      );
    if (light)
      within(into, 'clear', own, builder => metalBench(builder, { ...own, detail: 2 }, glass).casing([-x + jamb, top + jamb, -PANE / 2], [x - jamb, high - jamb, PANE / 2])); // prettier-ignore
    const hung = leavesIn(own, [0, threshold, line], { wide: inner, high: top - threshold, leaves, hand });
    return { leaves: hung, over: standAt(own, [0, high, 0], wide, deep) };
  },
);
