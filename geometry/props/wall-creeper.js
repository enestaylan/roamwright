/**
 * A creeper that covers a wall: its stems fork up from a foot, and over them its leaves lie like slates, thick in the middle and thin at the rim.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { wallCreeper } from 'roamwright/geometry/props/wall-creeper.js';
 *
 * const green = new GeometryBuilder();
 * wallCreeper(green, { wide: 5, high: 9, top: 0.3 }); // a green cone up the end wall of a house
 * wallCreeper(green, { wide: 8, high: 3, top: 1, leaf: [0x8a2f22, 0xa4452a] }); // a whole low wall, red in October
 * ```
 *
 * @level part
 * @need a wall under ivy or creeper
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';

const HANGS = 0.55, // how far a leaf's tip leans out from the wall, against its length
  ROUGH = 0.34, // how far the rim of the green goes in and out, as a share of its half breadth
  STEPS = 6; // pieces to a stem

/** Leaves on the wall `z = 0`, seen from +z, from the ground up. Joint: `heart`, the middle of the green. */
export const wallCreeper = definePart(
  'wallCreeper',
  {
    wide: [4, 0.2, 80, 'm'], // where it is broadest, at its foot
    high: [6, 0.2, 60, 'm'],
    top: [0.35, 0, 1, 'times'], // how broad it still is at its top, of `wide`
    leaf: [[0x3a5a2c, 0x466a34, 0x30502a, 0x547338]], // a colour, or a list of them
    leafLong: [0.17, 0.03, 0.6, 'm'],
    thick: [1.5, 0.1, 6, 'times'], // how often its leaves would cover the wall, laid side by side
    out: [0.12, 0, 1, 'm'], // how far before the wall the thickest of it stands
    clear: [[]], // openings it is cut back from, each `[x, y, wide, high]` with `x` the middle and `y` the lower edge
    stem: [0x5a4a38],
  },
  (into, own) => {
    const { wide, high, top, leaf, leafLong, thick, out, clear, stem, detail, seed } = own,
      chance = mulberry32(seed),
      tones = [leaf].flat(),
      waves = Array.from({ length: 5 }, (_, i) => [(1.1 + i) * (0.7 + 0.6 * chance()), chance() * 7, 1 / (1.6 + i)]),
      // half the breadth at a height: one side runs otherwise than the other
      half = (y, side) => {
        const rough = waves.reduce((sum, [often, from, much]) => sum + much * Math.sin((y / high) * often * 5 + from + side * 2.1), 0) / 2;
        return (wide / 2) * (1 - (1 - top) * (y / high) ** 1.25) * (1 - ROUGH / 2 + (ROUGH / 2) * rough);
      },
      crown = x => high * (1 - 0.16 * Math.abs(Math.sin(x * 1.7 + seed)) - 0.08 * Math.abs(Math.sin(x * 4.3))),
      isOpen = (x, y) => clear.some(([cx, cy, w, h]) => Math.abs(x - cx) < w / 2 && y > cy && y < cy + h + leafLong),
      scale = detail ? 1.5 : 1,
      long = leafLong * scale,
      count = Math.ceil((wide * high * thick) / (long * long * 0.55));
    within(into, 'leaf', own, builder => {
      for (let i = 0; i < Math.max(2, Math.round(wide * 1.4)); i++) {
        const foot = ((i + 0.5) / Math.max(2, Math.round(wide * 1.4)) - 0.5) * wide * 0.8,
          lean = (chance() - 0.5) * 0.5,
          tall = high * (0.5 + 0.35 * chance()),
          points = Array.from({ length: STEPS + 1 }, (_, k) => {
            const y = (k / STEPS) * tall;
            return [foot * (1 - (1 - top) * (y / high)) + Math.sin(y * 1.3 + i) * lean, y, 0.02];
          });
        limb(builder, points, { thick: 0.025, tip: 0.3, sides: 3, chance }, C(stem));
      }
      for (let i = 0; i < count; i++) {
        const y = chance() * high,
          x = (chance() - 0.5) * wide,
          reach = half(y, Math.sign(x)),
          rim = Math.min(1, (reach - Math.abs(x)) / (wide * 0.12 + 0.1), (crown(x) - y) / (high * 0.1 + 0.1));
        // thin at the rim, where single shoots go on
        if (rim <= 0 || chance() > 0.25 + 0.75 * rim || isOpen(x, y)) continue;
        const size = long * (0.65 + 0.6 * chance()) * (0.7 + 0.3 * rim),
          turn = (chance() - 0.5) * 1.5,
          deep = 0.02 + out * rim * chance(),
          [sin, cos] = [Math.sin(turn), Math.cos(turn)],
          at = (side, down) => [x + cos * side + sin * down, y + sin * side - cos * down, deep + (down / size) * size * HANGS],
          tone = C(pickR(chance, tones), 0.14, chance).map(value => value * (0.55 + 0.45 * (deep / (out + 0.02)))),
          [stalk, left, tip, right] = [at(0, 0), at(-size * 0.42, size * 0.42), at(0, size), at(size * 0.42, size * 0.42)],
          slant = Math.hypot(1, HANGS),
          normal = [(-sin * HANGS) / slant, (cos * HANGS) / slant, 1 / slant];
        for (const corner of [stalk, left, tip, stalk, tip, right]) builder.raw(...corner, ...normal, ...tone);
      }
    });
    return { heart: standAt(own, [0, high / 2, 0], wide, out) };
  },
);
