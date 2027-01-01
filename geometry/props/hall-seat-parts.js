/**
 * What an audience sits in: a row of seats that tip up, bolted to the floor, and the long desk before them. Both run along a straight row or a bent
 * one, so they stand on the joints of `raisedRows` with nothing told.
 *
 * ```js
 * import { rowDesk, tipSeats } from 'roamwright/geometry/props/hall-seat-parts.js';
 *
 * const { seats } = tipSeats(into, { wide: 6, filled: 'padded', cloth: 0x7a2430, arms: true, tipped: 0.4 }); // a cinema's, some of them up
 * tipSeats(into, { wide: 3, high: 0.5, tall: 0.75, tipped: 1, foot: 'none', wood: 0x3d2718 }); // choir stalls, hung from the wall behind
 * rowDesk(into, { wide: 6 }); // a lecture hall's, with a skirt before the knees
 * rowDesk(into, { wide: 3, front: 'open', slope: 0.3, high: 1, wood: 0x3d2718 }); // a lectern as long as a pew
 * ```
 *
 * @level part
 * @need a row of folding seats, for a lecture hall, a theatre, a cinema or a stand; the long desk before one
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { flatPiece, timber } from './timber.js';
import { WOODEN } from './plank-top.js';
import { mulberry32 } from '../../math/numbers/random.js';

const UP_AGAINST_BACK = 1.32, // radians a seat folds up by
  BOARD = 0.018, // metres of a plywood seat
  PAD = 0.075, // of a stuffed one
  DESK_LENGTH = 1.6; // metres of a bent desk made as one straight board

/**
 * Places along a row, straight or bent.
 *
 * @param {number} radius How far before the row the middle is that it is bent round, metres; 0 for a straight one.
 * @param {number} along Metres along it from its middle, to the right as one sits.
 * @returns {{ x: number, z: number, turn: number }} The place, and which way what stands there looks, radians from +z.
 */
export function alongRow(radius, along) {
  if (!radius) return { x: along, z: 0, turn: 0 };
  const angle = along / radius;
  return { x: Math.sin(angle) * radius, z: radius - Math.cos(angle) * radius, turn: -angle };
}

// A sheet that hangs from its back edge at the joint, as far out as it is deep, tipped up by an angle.
const hinged = (frame, y, z, angle) =>
  frame
    .clone()
    .multiply(new Matrix4().makeTranslation(0, y, z))
    .multiply(new Matrix4().makeRotationX(-angle));

// A seat's outline from its hinge outwards, its two far corners rounded.
const rounded = (wide, deep, cut, detail) => {
  const turns = detail ? 1 : 3,
    corner = (x, z, from) =>
      Array.from({ length: turns + 1 }, (_, i) => {
        const angle = from - ((Math.PI / 2) * i) / turns;
        return [x + Math.cos(angle) * cut, z + Math.sin(angle) * cut];
      });
  return [
    [-wide / 2, 0],
    ...corner(cut - wide / 2, deep - cut, Math.PI),
    ...corner(wide / 2 - cut, deep - cut, Math.PI / 2),
    [wide / 2, 0],
  ];
};

/**
 * The seats. Joints: `seats`, the top of each, `wide`, `deep` and with `tipped` true where nobody has let it down; `backs`, the middle behind each
 * at the head of its back, for a folding board or a number.
 */
export const tipSeats = definePart(
  'tipSeats',
  {
    wide: [null, 0.3, 200, 'm'], // of the whole row; null, what the joint has room for
    each: [0.54, 0.3, 3, 'm'], // from the middle of one to the next, as near as the row allows
    high: [0.44, 0.2, 1.2, 'm'], // of the seat when it is down
    deep: [0.4, 0.15, 1.2, 'm'],
    tall: [0.42, 0.1, 1.6, 'm'], // of the back over the seat
    lean: [0.17, 0, 0.6, 'radians'],
    radius: [null, 0, 400, 'm'], // null, as the row it stands on is bent
    back: [-0.16, -3, 3, 'm'], // where the hinge stands, before (+) or behind (-) the middle of the row
    sit: [null, 0, 1.2, 'm'], // metres from the hinge to the seat joint, normally near the middle of the pan
    filled: ['boards'], // or 'padded'
    arms: [false],
    tipped: [0.7, 0, 1], // the share of them that are up, nobody having sat there
    foot: ['rail'], // one beam on posts; or 'posts', a stand under each arm; or 'none', hung from the riser behind
    cloth: [0x7a2f2a],
    welt: [null], // the cloth band around each cushion, normally the colour of the faces
    metal: [0x54575a],
    ...WOODEN,
  },
  (into, own) => {
    const { fits, each, high, deep, tall, lean, back, filled, arms, tipped, foot, cloth, metal, wood, wear, seed, detail } = own,
      wide = own.wide ?? (fits?.wide ?? 2.2) - 0.06,
      radius = own.radius ?? fits?.radius ?? 0,
      count = Math.max(1, Math.floor(wide / each + 0.02)),
      step = wide / count,
      chance = mulberry32(seed),
      ease = detail ? 0 : 0.003 + 0.004 * wear,
      padded = filled === 'padded',
      rim = padded && own.welt != null ? C(own.welt) : undefined,
      thick = padded ? PAD : BOARD,
      broad = step - (arms ? 0.075 : 0.045),
      steel = C(metal),
      seats = [],
      backs = [];
    for (let i = 0; i < count; i++) {
      const { x, z, turn } = alongRow(radius, (i + 0.5) * step - wide / 2),
        frame = standAt({}, [x, 0, z], broad, deep, { turn }).at.multiply(new Matrix4().makeTranslation(0, 0, back)),
        up = chance() < tipped,
        tone = 0.9 + 0.2 * chance(),
        placed = at => ({ ...own, at: own.at ? own.at.clone().multiply(at) : at });
      // the seat turns on a rod just under its back edge
      const seat = hinged(frame, high - thick, 0.02, up ? UP_AGAINST_BACK : 0.04),
        rest = frame
          .clone()
          .multiply(new Matrix4().makeTranslation(0, high + 0.05, 0))
          .multiply(new Matrix4().makeRotationX(-Math.PI / 2 - lean));
      within(into, padded ? 'cloth' : 'wood', placed(seat), builder =>
        flatPiece(
          builder,
          rounded(broad, deep, 0.06, detail),
          { low: 0, high: thick, ease: padded ? 0.02 : ease, tone, rim, dished: detail ? 0 : 0.008 },
          C(padded ? cloth : wood),
        ),
      );
      within(into, padded ? 'cloth' : 'wood', placed(rest), builder =>
        flatPiece(
          builder,
          rounded(broad, tall - 0.05, 0.07, detail),
          { low: -thick / 2, high: thick / 2, ease: padded ? 0.02 : ease, tone: tone * 0.97, rim },
          C(padded ? cloth : wood),
        ),
      );
      const top = frame.clone().multiply(new Matrix4().makeTranslation(0, high, own.sit ?? deep / 2 + 0.03));
      seats.push({ at: own.at ? own.at.clone().multiply(top) : top, wide: broad, deep, bone: own.bone, tipped: up });
      const head = frame.clone().multiply(new Matrix4().makeTranslation(0, high + tall * Math.cos(lean), -tall * Math.sin(lean) - thick));
      backs.push({ at: own.at ? own.at.clone().multiply(head) : head, wide: broad, bone: own.bone });
    }
    within(into, 'iron', own, builder => {
      const bar = (from, to, broadly, thickly, more) =>
          timber(builder, from, to, { wide: broadly, thick: thickly, ease: detail ? 0 : 0.002, step: Infinity, ...more }, steel),
        spot = (i, y, out = 0) => {
          const { x, z, turn } = alongRow(radius, i * step - wide / 2),
            reach = back + out;
          return [x + Math.sin(turn) * reach, y, z + Math.cos(turn) * reach];
        };
      const stands =
        foot === 'none' ? [] : Array.from({ length: count + 1 }, (_, i) => i).filter(i => foot === 'posts' || i % 3 === 0 || i === count);
      if (foot === 'rail') for (let i = 0; i < count; i++) bar(spot(i, high - 0.12), spot(i + 1, high - 0.12), 0.05, 0.05);
      for (const i of stands) {
        bar(spot(i, 0), spot(i, foot === 'posts' ? high + tall * 0.5 : high - 0.1), 0.05, 0.03, { tones: [0.8, 1] });
        bar(spot(i, 0.008, -0.12), spot(i, 0.008, 0.14), 0.07, 0.016);
      }
      // the stays that carry each back
      if (!detail)
        for (let i = 0; i <= count; i++) bar(spot(i, high - 0.14), spot(i, high + tall * 0.55, -Math.sin(lean) * tall * 0.6), 0.03, 0.012);
    });
    if (arms)
      within(into, 'wood', own, builder => {
        for (let i = 0; i <= count; i++) {
          const { x, z, turn } = alongRow(radius, i * step - wide / 2),
            at = reach => [x + Math.sin(turn) * (back + reach), high + 0.21, z + Math.cos(turn) * (back + reach)];
          timber(
            builder,
            at(-0.03),
            at(0.3),
            { wide: 0.05, thick: 0.03, ease, step: Infinity, across: [Math.cos(turn), 0, -Math.sin(turn)] },
            C(wood),
          );
        }
      });
    return { seats, backs };
  },
);

/**
 * The long desk before a row. Its joint is the middle of the row it serves. Joints: `top`, the middle of the board, and `places`, one for whoever sits
 * at it.
 */
export const rowDesk = definePart(
  'rowDesk',
  {
    wide: [null, 0.3, 200, 'm'],
    each: [0.54, 0.3, 3, 'm'], // of a place
    deep: [0.34, 0.1, 1.2, 'm'],
    high: [0.75, 0.3, 1.6, 'm'],
    thick: [0.028, 0.008, 0.2, 'm'],
    out: [0.42, -3, 4, 'm'], // from the row's middle to the board's
    slope: [0, 0, 0.6, 'radians'], // towards whoever writes
    radius: [null, 0, 400, 'm'],
    front: ['panel'], // a skirt before the knees; or 'open'
    skirt: [0.42, 0.05, 1.4, 'm'], // its height, down from the board
    every: [1.65, 0.4, 6, 'm'], // from one foot to the next
    paint: [0x8f9296], // of the skirt and the feet
    ...WOODEN,
  },
  (into, own) => {
    const { fits, each, deep, high, thick, out, slope, front, skirt, every, paint, wood, wear, detail } = own,
      wide = own.wide ?? (fits?.wide ?? 2.2) - 0.06,
      bent = own.radius ?? fits?.radius ?? 0,
      radius = bent ? Math.max(0.5, bent - out) : 0, // the desk lies nearer the middle than its row does
      long = bent ? (wide * radius) / bent : wide,
      places = Math.max(1, Math.floor(wide / each + 0.02)), // count at the seats, before the curve shortens the desk
      pieces = radius ? Math.max(1, Math.ceil(long / DESK_LENGTH)) : 1,
      drop = Math.tan(slope) * deep,
      ease = detail ? 0 : 0.002 + 0.005 * wear,
      place = (along, y, reach = 0) => {
        const { x, z, turn } = alongRow(radius, along);
        return [x + Math.sin(turn) * reach, y, z + out + Math.cos(turn) * reach];
      },
      colour = C(paint);
    within(into, 'wood', own, builder => {
      for (let i = 0; i < pieces; i++) {
        const a = (long * i) / pieces - long / 2,
          b = (long * (i + 1)) / pieces - long / 2;
        timber(
          builder,
          place(a, high - thick / 2 - drop / 2),
          place(b, high - thick / 2 - drop / 2),
          { wide: deep, thick, ease, across: [0, slope ? Math.sin(slope) : 0, Math.cos(slope)] },
          C(wood),
        );
      }
    });
    within(into, 'iron', own, builder => {
      if (front === 'panel')
        for (let i = 0; i < pieces; i++) {
          const a = (long * i) / pieces - long / 2,
            b = (long * (i + 1)) / pieces - long / 2,
            y = high - thick - skirt / 2;
          timber(
            builder,
            place(a, y, deep / 2 - 0.025),
            place(b, y, deep / 2 - 0.025),
            { wide: skirt, thick: 0.018, ease, across: [0, 1, 0], step: 1 },
            colour,
          );
        }
      // Bolt the uprights between neighbours, with the entire base on the tread even when the board overhangs it.
      const feet = Math.min(places, Math.max(1, Math.round(long / every))),
        toe = Math.min(deep / 2 - 0.02, (fits?.deep ?? Infinity) / 2 - out - 0.035),
        heel = Math.min(-deep / 2 + 0.06, toe - 0.1),
        post = Math.max(heel, toe - 0.07);
      for (let i = 0; i <= feet; i++) {
        const gap = Math.round((places * i) / feet),
          along = i === 0 ? 0.06 - long / 2 : i === feet ? long / 2 - 0.06 : (long * gap) / places - long / 2,
          { turn } = alongRow(radius, along);
        timber(
          builder,
          place(along, 0.012, post),
          place(along, high - thick, post),
          { wide: 0.045, thick: 0.045, ease, step: Infinity, tones: [0.8, 1] },
          colour,
        );
        // a foot curved forward along the floor, as these are cast
        timber(
          builder,
          place(along, 0.012, toe),
          place(along, 0.012, heel),
          { wide: 0.05, thick: 0.024, ease, step: Infinity, across: [Math.cos(turn), 0, -Math.sin(turn)] },
          colour,
        );
      }
    });
    return {
      top: standAt(own, place(0, high), long, deep),
      places: Array.from({ length: places }, (_, i) => {
        const along = ((i + 0.5) * long) / places - long / 2,
          { turn } = alongRow(radius, along);
        return standAt(own, place(along, high), long / places, deep, { turn });
      }),
    };
  },
);
