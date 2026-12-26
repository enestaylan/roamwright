/**
 * What a ship of war shows on her outside, each a part: the shields of her crew hung along her sides, and the carved head of a beast on her stem.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 * import { beastHead, hungShields } from 'roamwright/geometry/ships/ship-war-gear.js';
 *
 * const warship = new GeometryBuilder();
 * const { rail, stem } = hull(warship, { long: 24, wide: 5, stern: 'pointed' });
 * hungShields(warship, { at: rail.at, fits: rail, count: 14, round: true });
 * beastHead(warship, { at: stem.at, fits: stem, size: 1.4, ears: 0.3 });
 * ```
 *
 * @level part
 * @need shields along a ship's side, or a beast's head carved on her stem
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { aboard, shipUnder } from './ship-vessel.js';

const BRONZE = 0xb68b4a,
  IRON = 0x363132;

/** Shields in rows along her sides, over the rail or down her planks, evenly from `ahead` back over `run`. `side` 1 starboard, -1 port, 0 both. */
export const hungShields = definePart(
  'hungShields',
  {
    count: [16, 1, 200], // in each row
    rows: [1, 1, 6],
    side: [0, -1, 1],
    ahead: [null, -100, 100, 'm'], // where the foremost hangs, from her middle; null, as far before it as the last is behind
    run: [null, 0.1, 200, 'm'], // from the foremost to the last; null, six tenths of her length
    drop: [0.13, -1, 10, 'm'], // how far under the rail the upper ends of a row are
    apart: [0.66, 0, 10, 'm'], // from one row down to the next
    wide: [0.95, 0.1, 4, 'm'],
    high: [0.78, 0.1, 4, 'm'],
    thick: [0.12, 0.01, 1, 'm'],
    out: [0.02, 0, 2, 'm'], // how far they hang off her planks, over a wale that stands out of them
    round: [false],
    tones: [[0xae8148, 0xae8148, 0xc19f5f]], // one after another along the row
    vary: [0.16, 0, 1],
    boss: [0.33, 0, 2, 'm'], // across the knob in the middle, 0 for none
    metal: [BRONZE],
  },
  (into, own) => {
    const vessel = shipUnder(own, 'shields hang from the "rail" of a hull'),
      { lines, far, hash } = vessel,
      { sph, box, cyl } = defaultUnitShapes(),
      { count, rows, drop, wide, high, thick, out, boss, tones, vary } = own,
      run = own.run ?? lines.L * 1.2,
      first = own.ahead === null ? -run / 2 : -own.ahead,
      metal = C(own.metal);
    aboard(into, vessel, parts => {
      for (const side of own.side ? [own.side] : [-1, 1])
        for (let row = 0; row < rows; row++)
          for (let i = 0; i < count; i++) {
            const z = first + ((i + (row % 2) * 0.4) * run) / Math.max(1, count - 1),
              head = lines.top(z) - drop - row * own.apart,
              // it lies against her planks there: out by her breadth, and leaning with her side
              [low, up] = [head - high, head].map(y => lines.frame(z, lines.uAt(z, y))),
              lean = Math.atan2(low[0] - up[0], high),
              [x, y] = [(low[0] + up[0]) / 2 + out + thick / 2, head - high / 2],
              tone = dim(C(tones[i % tones.length]), 1 + vary * (hash(i, row, side + 7) * 2 - 1));
            parts.hull.add(
              own.round ? cyl : box,
              tone,
              own.round
                ? TRS(side * (x - thick / 2), y, up[2], high, thick, high, 0, 0, side * (lean - Math.PI / 2))
                : TRS(side * (low[0] + out + thick / 2), head - high, up[2], thick, high, wide, 0, 0, side * lean),
            );
            if (boss && !far) parts.iron.add(sph, metal, TRS(side * (x + thick / 2), y, up[2], boss * 0.6, boss, boss));
          }
    });
    return {};
  },
);

// A beast's head, along its length: how far out, how high its middle lies, half its breadth, how far up and down it goes from there; in shares of its size.
const SKULL = [
    [-0.32, -0.12, 0.2, 0.24, 0.3],
    [-0.12, 0.02, 0.27, 0.27, 0.3],
    [0.06, 0.05, 0.29, 0.26, 0.24],
    [0.2, 0.03, 0.26, 0.22, 0.14],
    [0.33, -0.03, 0.17, 0.15, 0.07],
    [0.5, -0.07, 0.135, 0.12, 0.05],
    [0.64, -0.09, 0.12, 0.105, 0.05],
    [0.7, -0.1, 0.075, 0.07, 0.04],
    [0.71, -0.1, 0.001, 0.001, 0.001],
  ],
  JAW = [
    [-0.02, -0.17, 0.2, 0.05, 0.12],
    [0.2, -0.19, 0.165, 0.04, 0.1],
    [0.42, -0.2, 0.115, 0.025, 0.07],
    [0.58, -0.2, 0.09, 0.02, 0.055],
    [0.63, -0.2, 0.001, 0.001, 0.001],
  ],
  TEETH = [0.3, 0.38, 0.46, 0.54, 0.62];

// What stands between two rows of such a list, `at` from 0 to 1 along it.
function between(list, at) {
  const place = at * (list.length - 1),
    i = Math.min(list.length - 2, Math.floor(place));
  return list[i].map((value, k) => lerp(value, list[i + 1][k], place - i));
}

/**
 * The head of a beast with its neck, carved out of the timber her stem runs up into, looking out over the sea; its jaws open by `gape`. With tall `ears`
 * it is a wolf or a horse, with none and a long neck a serpent.
 */
export const beastHead = definePart(
  'beastHead',
  {
    size: [2.4, 0.1, 30, 'm'], // from the back of the skull to the nose, about
    rise: [1.6, -2, 60, 'm'], // how high the middle of the skull is over the joint
    reach: [0.9, -10, 60, 'm'], // and how far before it
    foot: [[-1.2, -1.4]], // where the neck grows out of the stem, up and ahead of the joint
    thick: [1.05, 0.05, 20, 'm'], // the neck at its foot
    ears: [0.34, 0, 2], // how tall, as a share of its size
    gape: [0.3, 0, 1, 'radians'],
    nods: [0.12, -1, 1, 'radians'], // how far its nose points down
    mane: [0.07, 0, 0.4], // how deep the locks down its neck are cut
    wood: [0x735039],
    muzzle: [null], // the end of its snout, where it is paler; null, the same wood
    metal: [IRON], // its nose
    eyes: [BRONZE],
    teeth: [0xcbbd9c],
  },
  (into, own) => {
    const vessel = shipUnder(own, 'a beast is carved on the "stem" of a hull'),
      { far, lines } = vessel,
      { size, rise, reach, foot, thick, ears, gape, nods } = own,
      { sph, cone6 } = defaultUnitShapes(),
      [, high, stem] = lines.frame(-lines.L, 1),
      wood = C(own.wood),
      snout = own.muzzle === null ? wood : C(own.muzzle),
      middle = [high + rise, stem - reach],
      [rounds, along] = far ? [6, 6] : [18, 20],
      // a point of the skull, `turn` radians down round the hinge of the jaw
      placed = ([x, y, out], turn) => {
        const [c, s] = [Math.cos(turn + nods), Math.sin(turn + nods)];
        return [x * size, middle[0] + size * (y * c - out * s), middle[1] - size * (out * c + y * s)];
      },
      loft = (builder, list, turn, tone) =>
        sampleSurface(
          builder,
          rounds,
          along,
          (u, v) => {
            const [out, y, half, up, down] = between(list, v),
              a = u * Math.PI * 2,
              s = Math.sin(a);
            return placed([Math.cos(a) * half, y + s * (s > 0 ? up : down), out], turn);
          },
          tone,
        );
    aboard(into, vessel, parts => {
      const from = [high + foot[0], stem - foot[1]],
        bend = [lerp(from[0], middle[0], 0.35), lerp(from[1], middle[1], 0.85)],
        to = placed([0, -0.08, -0.12], 0).slice(1);
      sampleSurface(
        parts.hull,
        far ? 6 : 28,
        far ? 4 : 14,
        (u, v) => {
          const [y, z] = [0, 1].map(k => lerp(lerp(from[k], bend[k], v), lerp(bend[k], to[k], v), v)),
            [dy, dz] = [0, 1].map(k => lerp(bend[k] - from[k], to[k] - bend[k], v)),
            length = Math.hypot(dy, dz),
            a = u * Math.PI * 2,
            // the locks run down its nape and its sides, and none under its throat
            cut = far ? 0 : own.mane * Math.max(0, Math.cos(a) + 0.5) * Math.sin(a * 9 + v * 9),
            wide = lerp(thick * 0.5, size * 0.2, v) * (1 + cut),
            deep = lerp(thick * 0.75, size * 0.26, v) * (1 + cut);
          return [Math.sin(a) * wide, y - (Math.cos(a) * deep * dz) / length, z + (Math.cos(a) * deep * dy) / length];
        },
        wood,
      );
      loft(parts.hull, SKULL, 0, (_, v) => (v > 0.45 ? snout : wood));
      loft(parts.hull, JAW, gape, (_, v) => (v > 0.4 ? snout : wood));
      for (const side of [-1, 1]) {
        if (ears) {
          const [root, tip] = [placed([side * 0.17, 0.2, -0.06], 0), placed([side * 0.25, 0.22 + ears, -0.1], 0)];
          stick(parts.hull, root, tip, size * 0.17, wood, cone6);
        }
        if (far) continue;
        const at = (place, turn = 0) => placed([side * place[0], place[1], place[2]], turn);
        stick(parts.hull, at([0.1, 0.17, 0.3]), at([0.25, 0.21, 0.06]), size * 0.07, wood); // its brow
        parts.iron.add(sph, C(own.eyes), TRS(...at([0.215, 0.12, 0.19]), size * 0.075, size * 0.06, size * 0.09));
        parts.iron.add(sph, C(own.metal), TRS(...at([0.045, -0.05, 0.685]), size * 0.09, size * 0.075, size * 0.08));
        if (!gape) continue;
        const ivory = C(own.teeth);
        for (const [i, out] of TEETH.entries()) {
          const long = i === 3 ? 0.1 : 0.05,
            half = lerp(0.13, 0.08, i / 4);
          stick(parts.hull, at([half, -0.12, out]), at([half, -0.12 - long, out + 0.01]), size * 0.03, ivory, cone6);
          if (out < 0.56)
            stick(parts.hull, at([half * 0.8, -0.2, out], gape), at([half * 0.8, -0.18 + long, out], gape), size * 0.025, ivory, cone6);
        }
      }
    });
    return {};
  },
);
