/**
 * What a creature wears on its body (creature-parts.js): ears, horns, a crest of blades, a mane, and the coat of hair or the hide of scales it is covered in.
 *
 * ```js
 * import { head } from 'roamwright/geometry/animals/creature-parts.js';
 * import { coat, horns } from 'roamwright/geometry/animals/creature-wear.js';
 * import { createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';
 *
 * const shape = createCreatureShape();
 * const { brow } = head(shape, { long: 0.5 });
 * horns(shape, { at: brow.at, fits: brow, long: 0.9, curl: -1.4 }); // a pair, for they stand on the brow
 * coat(shape, { color: 0x6b4a32, back: 0x35261c, long: 0.07 });
 * ```
 *
 * @level part
 * @need horns, ears, a mane, a coat of hair or a hide of scales for a beast
 * @module
 */
import { Vector3 } from 'three';
import { lerp } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { definePart } from '../builder/assemble.js';
import { HORN, taper } from './horny-taper.js';

const PIECES = [14, 6, 3], // of a horn along it, near, in the middle and far off,
  SIDES = [12, 7, 4]; // and round it
const AT = new Vector3();

/**
 * The ears of a head: its own, longer, broader or hanging. `lift` is how they are held: 1 upright, 0 out to the side, -1 hanging. A head told of no `ears`
 * part has none.
 */
export const ears = definePart(
  'ears',
  {
    long: [1, 0.2, 4, 'times'],
    wide: [1, 0.2, 3, 'times'],
    lift: [null, -1, 1],
    tufts: [0, 0, 1],
  },
  (shape, { long, wide, lift, tufts }) => {
    const { ear } = shape.head.wears;
    if (!ear) return {};
    const { shell } = ear,
      side = lift === null ? null : Math.cos((lift * Math.PI) / 2.2);
    shape.head.ear = {
      ...ear,
      ...(tufts && { hair: { within: 'pale', fringe: 0.3 * tufts, ...ear.hair } }),
      shell: {
        ...shell,
        height: shell.height * long,
        width: shell.width * wide,
        ...(lift !== null && {
          up: [Math.max(0.25, side), Math.sin((lift * Math.PI) / 2.2), -0.25],
          bend: lift < 0 ? 0.5 * -lift : (shell.bend ?? 0),
        }),
      },
    };
    return {};
  },
);

/**
 * A pair of horns, or one in the middle where the joint is `head.crown` or `head.nose`. Each leaves the joint leaning `out` to its side and `back`, radians, and
 * turns `curl` radians back and down over its length (less than 0 turns it up and forward) and `inward` towards the other. `rings` is how deep its ridges are.
 */
export const horns = definePart(
  'horns',
  {
    long: [0.4, 0.005, 12, 'm'],
    thick: [null, 0.002, 3, 'm'],
    out: [0.5, -0.5, 1.7, 'radians'],
    back: [0.5, -1.6, 2.4, 'radians'],
    curl: [0.9, -7, 9, 'radians'],
    inward: [0.4, -2, 3, 'radians'],
    rings: [0.35, 0, 1],
    flat: [1, 0.3, 1],
    color: [0x4a4136],
    tip: [0x1c1916],
  },
  (shape, { at, long, thick, out, back, curl, inward, rings, flat, color, tip }) => {
    const root = AT.setFromMatrixPosition(at).toArray(),
      wide = 0.5 * (thick ?? 0.16 * long),
      middle = root[0] < 1e-6,
      steps = 24,
      // it stands up out of the bone before it leans, so that no light shows under it
      line = [[root[0], root[1] - 1.1 * wide, root[2]], [...root]];
    for (let i = 0; i < steps; i++) {
      const t = i / steps,
        lean = back + curl * t,
        aside = middle ? 0 : out - inward * t,
        step = [Math.sin(aside), Math.cos(aside) * Math.cos(lean), -Math.cos(aside) * Math.sin(lean)];
      line.push(line.at(-1).map((v, c) => v + (step[c] * long) / steps));
    }
    const colours = [C(color), C(tip)],
      ridges = 5 + 9 * Math.sqrt(long),
      stout = t => (1 - t) ** 1.2 * Math.sin(t * ridges * 2 * Math.PI);
    shape.worn.push((draw, { detail, bones }) => {
      for (const side of middle ? [1] : [1, -1])
        taper(draw, {
          line: line.map(([x, y, z]) => [side * x, y, z]),
          rows: detail > 1 && rings ? Math.round(3 * ridges) : PIECES[2 - detail] + (detail > 1 ? Math.round(Math.abs(curl) * 4) : 0),
          sides: SIDES[2 - detail],
          thick: t => wide * ((1 - t ** 1.7) * 0.94 + 0.06 * (1 - t)),
          ridge: detail > 1 && rings ? t => 0.13 * rings * stout(t) : null,
          flat,
          color: t => colours[0].map((v, c) => lerp(v, colours[1][c], Math.min(1, Math.max(0, (t - 0.35) / 0.5)))),
          tag: HORN,
          bone: bones.indexOf('head'),
        });
    });
    return {};
  },
);

/**
 * A row of horny blades down the back. `from` and `to` are where it begins and ends, 0 the root of the tail and 1 the shoulders, going on over the tail below 0 and
 * up the neck to 2; `long` is the tallest one's, `count` how many, `lean` how far they lie back.
 */
export const crest = definePart(
  'crest',
  {
    long: [0.12, 0.002, 6, 'm'],
    count: [18, 1, 200],
    from: [-0.6, -1, 2],
    to: [1.8, -1, 2],
    lean: [0.5, -0.5, 1.4, 'radians'],
    thick: [0.4, 0.05, 2],
    color: [0x3a332a],
  },
  (shape, { long, count, from, to, lean, thick, color }) => {
    const { tail = [], trunk, neck = [] } = shape.runs,
      shade = C(color),
      // a place in one of the runs, as [up on the back, along, the bone]
      on = u => {
        const run = u < 0 ? tail : u > 1 ? neck : trunk;
        if (!run.length) return null;
        const s = (u < 0 ? u + 1 : u > 1 ? u - 1 : u) * (run.length - 1),
          i = Math.min(run.length - 2, Math.floor(s)),
          [a, b] = [run[i], run[i + 1]],
          t = s - i;
        return { up: lerp(a[0] + a[2], b[0] + b[2], t), along: lerp(a[1], b[1], t), bone: t < 0.5 ? a[7] : b[7] };
      };
    shape.worn.push((draw, { detail, bones }) => {
      if (!detail) return;
      for (let i = 0; i < count; i++) {
        const share = (i + 0.5) / count,
          place = on(lerp(from, to, share));
        if (!place) continue;
        const high = long * (0.25 + 0.75 * Math.sin(Math.PI * share) ** 0.7),
          root = [0, place.up - 0.18 * high, place.along],
          bent = [0.4, 1.15].map(k => [0, root[1] + Math.cos(lean * k) * high * k, root[2] - Math.sin(lean * k) * high * k]);
        taper(draw, {
          line: [root, ...bent],
          rows: detail > 1 ? 4 : 2,
          sides: detail > 1 ? 8 : 4,
          thick: t => 0.5 * thick * high * (1 - t ** 1.5),
          flat: 0.3,
          color: t => shade.map(v => v * lerp(0.8, 1.25, t)),
          tag: HORN,
          bone: bones.indexOf(place.bone),
        });
      }
    });
    return {};
  },
);

// What a tail may end in. Each gives the pieces of horn it is made of, for a tail that ends going back along -z: `line` in lengths of the end, [across, up, along],
// `thick` half of each piece's thickness there and `flat` how much of that it is from side to side.
const ENDS = {
  blade: [{ line: [[0, 0, 0.25], [0, 0, -0.2], [0, 0, -0.6], [0, 0, -1]], thick: t => 0.3 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.95 * t)) ** 1.3 + 0.004, flat: 0.16 }],
  club: [
    { line: [[0, 0, 0.3], [0, 0, -0.1], [0, 0, -0.55], [0, 0, -1]], thick: t => 0.1 + 0.27 * Math.sin(Math.PI * t ** 1.5) - 0.095 * t ** 6, flat: 1.25 },
    ...[1, -1].map(side => ({ line: [[side * 0.15, 0, -0.5], [side * 0.36, 0.05, -0.56], [side * 0.56, 0.12, -0.66]], thick: t => 0.12 * (1 - t), flat: 1 })),
  ],
  sting: [{ line: [[0, 0, 0.2], [0, 0.06, -0.15], [0, 0.32, -0.42], [0, 0.66, -0.36], [0, 0.88, -0.05]], thick: t => 0.13 * Math.sin(Math.PI * Math.min(1, 0.35 + 0.65 * t)) ** 0.8, flat: 1 }],
  spikes: [0.15, -0.3].flatMap(along => [1, -1].map(side => ({ line: [[side * 0.03, 0, along], [side * 0.3, 0.3, along - 0.18], [side * 0.55, 0.62, along - 0.5]], thick: t => 0.085 * (1 - t), flat: 1 }))),
}; // prettier-ignore

/**
 * What a tail ends in: a `shape` of `'blade'`, `'club'`, `'sting'` or `'spikes'`, of horn. `long` is its length, three times the tail's thickness there and more if not said, and
 * `wide` how stout it is. Stands on `tail.tip`.
 */
export const tailEnd = definePart(
  'tailEnd',
  {
    shape: ['blade'],
    long: [null, 0.005, 20, 'm'],
    wide: [1, 0.2, 4, 'times'],
    color: [0x4a4136],
    tip: [0x1c1916],
  },
  (shape, { at, fits, shape: named, long, wide, color, tip }) => {
    if (!Object.hasOwn(ENDS, named)) throw new Error(`A tail ends in no "${named}". It may be ${Object.keys(ENDS).join(', ')}.`);
    const root = AT.setFromMatrixPosition(at).toArray(),
      size = long ?? 4.5 * (fits?.wide ?? 0.1),
      colours = [C(color), C(tip)];
    shape.worn.push((draw, { detail, bones }) => {
      for (const { line, thick, flat } of ENDS[named])
        taper(draw, {
          line: line.map(([x, y, z]) => [root[0] + x * size * wide, Math.max(root[1] + y * size, 0.02 * size), root[2] + z * size]),
          rows: PIECES[2 - detail] + 2,
          sides: SIDES[2 - detail],
          thick: t => thick(t) * size * wide,
          flat,
          color: t => colours[0].map((v, c) => lerp(v, colours[1][c], t * t)),
          tag: HORN,
          bone: bones.indexOf('tail5'),
        });
    });
    return {};
  },
);

/**
 * Long hair down the back of the neck, which falls to both sides. `long` is the longest of it, `beard` as much again under the throat, 0 to 1, and `back` how far down
 * the back it goes on, 0 to 1. It is a part of a coat: over scales there is none.
 */
export const mane = definePart(
  'mane',
  {
    long: [0.25, 0.01, 4, 'm'],
    wide: [0.5, 0.1, 1],
    beard: [0, 0, 1],
    back: [0.1, 0, 1],
    color: [null],
  },
  (shape, told) => {
    shape.mane = told;
    return {};
  },
);

/**
 * A coat of hair. `color` is the body's, `back` what it darkens to above, `belly` what it pales to below. `pattern` lays `mark` on it: `'plain'`, `'stripes'`,
 * `'spots'`, `'patches'` or `'saddle'`, `marked` how strongly and `scale` how broadly. `socks` darkens the legs, 0 to 1. `long` is the hair's length on the body.
 */
export const coat = definePart(
  'coat',
  {
    color: [0x7a5c3e],
    back: [null],
    belly: [null],
    mark: [0x241a12],
    eye: [null],
    pattern: ['plain'],
    marked: [1, 0, 1],
    scale: [1, 0.2, 5, 'times'],
    socks: [0, 0, 1],
    long: [0.02, 0.002, 1.5, 'm'],
    shag: [0, 0, 1],
  },
  (shape, told) => {
    shape.cover = { hair: told };
    return {};
  },
);

/**
 * A bare hide or one of scales: `back`, `belly`, `mark` and `eye` are its colours, `size` how large its scales are, `raised` how far they stand up, `wrinkled`, `wet`
 * and `dust` 0 to 1.
 */
export const hide = definePart(
  'hide',
  {
    back: [0x4d4a3a],
    belly: [0x8c8468],
    mark: [0x2a2a22],
    eye: [0xb8862c],
    claw: [0x2a251f],
    size: [1, 0.2, 5, 'times'],
    raised: [1, 0, 2],
    wrinkled: [0.3, 0, 1],
    wet: [0.1, 0, 1],
    dust: [0.3, 0, 1],
    marked: [0.4, 0, 1],
  },
  (shape, { back, belly, mark, eye, claw, size, raised, wrinkled, wet, dust, marked }) => {
    shape.cover = {
      hide: {
        back,
        belly,
        mark,
        eye,
        claw,
        scales: [30 / size, 110 / size],
        raise: raised,
        wrinkled,
        wet,
        dust,
        bars: marked,
        blotch: marked,
      },
    };
    return {};
  },
);
