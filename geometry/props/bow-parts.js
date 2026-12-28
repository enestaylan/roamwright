/**
 * What shoots is put together from: a bow's stave, a crossbow's prod and the studs it is wound by. They stand on a haft as a tool's head does
 * (tool-parts.js): the middle of the grip is the origin.
 *
 * ```js
 * const into = new GeometryBuilder();
 * bowStave(into, {});
 * ```
 *
 * @level part
 * @need a bow or a crossbow of my own
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { TRS, plainUnitShapes, stick } from '../builder/primitives.js';
import { rod } from '../shapes/rod.js';
import { paint, stuffsOf } from '../builder/stuff.js';

const SHAPES = plainUnitShapes(),
  IRON = 0x454540,
  STEEL = 0xc3cbc8;

/** The bow of a crossbow across its stock, drawn and strung, and the rail the quarrel lies on. */
export const crossbowProd = definePart(
  'crossbowProd',
  { wide: [0.6, 0.2, 2, 'm'], iron: [IRON], steel: [STEEL], cord: [0xb8ac90] },
  (into, own) => {
    const { wide, iron, steel, cord } = own,
      share = wide / 0.6;
    inFrame(into, own, () => {
      for (const side of [-1, 1]) {
        into.add(SHAPES.box, paint(into, iron), TRS(side * 0.14 * share, 0.006, 0.44, 0.3 * share, 0.02, 0.032, side * 0.28));
        into.add(SHAPES.box, paint(into, cord), TRS(side * 0.135 * share, 0.012, 0.335, 0.31 * share, 0.005, 0.005, -side * 0.52));
      }
      into.add(SHAPES.box, paint(into, steel), TRS(0, 0.018, 0.2, 0.012, 0.008, 0.26));
    });
    return {};
  },
);

/** Studs or cuts that wind up a shaft: `count` of them from `from` on, `round` the shaft, eight to a turn. */
export const windingStuds = definePart(
  'windingStuds',
  { from: [0.12, -4, 4, 'm'], count: [56, 1, 400], rise: [0.012, 0.001, 0.2, 'm'], round: [0.019, 0.004, 0.2, 'm'], color: [0xa5987e] },
  (into, own) => {
    const { from, count, rise, round, color, detail } = own,
      stuff = paint(into, color);
    if (!detail)
      inFrame(into, own, () => {
        for (let i = 0; i < count; i++) {
          const a = (i * Math.PI) / 4;
          into.add(SHAPES.sph, stuff, TRS(round * Math.cos(a), round * Math.sin(a), from + i * rise, 0.006, 0.006, 0.018));
        }
      });
    return {};
  },
);

/** The stave of a recurved bow along z, its belly towards -y, with its string: `long` from tip to tip. Without it (`strung`) its bend goes out of it. */
export const bowStave = definePart(
  'bowStave',
  {
    long: [1.24, 0.3, 3, 'm'],
    bend: [0.2, 0, 1, 'm'],
    recurve: [0.04, 0, 0.5, 'm'],
    strung: [true],
    wood: [0x6a4a2a],
    leather: [0x2c2018],
    cord: [0xcfc4a4],
  },
  (into, own) => {
    const { long, recurve, strung, cord, detail } = own,
      bend = own.bend * (strung ? 1 : 0.4),
      { wood, leather } = stuffsOf(into, own),
      count = detail ? 6 : 16,
      back = s => bend * s * s - recurve * sstep(0.7, 1, Math.abs(s)),
      half = long / 2;
    rod(
      into,
      own,
      Array.from({ length: count + 1 }, (_, i) => {
        const s = -1 + (2 * i) / count,
          thin = 1 - 0.55 * Math.abs(s),
          held = Math.abs(s) < 0.1;
        return [s * half, 0.017 * thin * (held ? 1.12 : 1), 0.0105 * thin * (held ? 1.3 : 1), held ? leather : wood, -back(s)];
      }),
    );
    if (strung) inFrame(into, own, () => stick(into, [0, back(1), half], [0, back(1), -half], 0.0042, paint(into, cord)));
    return { grip: jointAt(own, 0, 0.03, 0.03) };
  },
);
