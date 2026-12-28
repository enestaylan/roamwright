/**
 * What the sea and the wind leave on a shore: the strand of weed and shell along the line a tide reached, and the dead crown of a palm that fell.
 *
 * ```js
 * import { wrackLine } from 'roamwright/geometry/props/shore-parts.js';
 *
 * wrackLine(into, { lines: [[[-30, 2], [0, 0], [30, 3]]], groundAt }); // dark weed at the line itself
 * wrackLine(into, { lines: [[[-30, 1], [0, -1], [30, 2]]], wide: 0.12, gone: 0.4, weed: 0x928468, shells: 1.2, groundAt }); // and shell a stride below
 * ```
 *
 * @level part
 * @need the tide line of a beach, its dry weed and broken shell; the dead crown of a fallen palm
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { creasedSheet } from '../shapes/creased-sheet.js';
import { fallenPalmFrond } from '../shapes/fallen-frond.js';
import { C, TRS } from '../builder/primitives.js';
import { layFrame } from '../builder/builder-frame.js';
import { underOf, within } from './craft.js';
import { fanShell } from './shell-parts.js';

const STEP = [0.25, 0.6, 1.6], // metres between two places along a strand, by detail
  ACROSS = [-1, -0.45, 0.1, 0.6, 1]; // where it is thickest, and its two thin edges

/** A strand of weed the tide has left along lines, crumpled, broken here and there, with shells in it. It has no joints: one steps over it. */
export const wrackLine = definePart(
  'wrackLine',
  {
    lines: [null], // `[[x, z], ...]` metres, each a tide's
    wide: [0.24, 0.02, 4, 'm'],
    high: [0.045, 0.004, 1, 'm'], // how thick it lies
    piece: [1.6, 0.2, 40, 'm'], // how long one runs before it is broken, about
    gone: [0.18, 0, 1], // the share of the line that has none
    strays: [0.25, 0, 5, 'm'], // how far it wanders to either side of the line
    weed: [[0x6a5a40, 0x5a4c34, 0x4e4630]], // a colour, or a list of them
    mottled: [0.1, 0, 0.5],
    shells: [0.4, 0, 20], // how many lie in each metre of it
    shell: [0xd8cdb6],
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
    stuff: ['cloth'],
  },
  (into, own) => {
    const { lines, wide, high, piece, gone, strays, mottled, shells, shell, stuff, detail, seed } = own;
    if (!lines?.length) throw new Error('A strand of weed runs along lines of places: `lines: [[[0, 0], [30, 2]]]`');
    const chance = mulberry32(seed),
      ground = underOf(own, into),
      tones = [own.weed].flat(),
      lying = [],
      strands = [];
    // one strand from `start` to `end` metres along the way from `a`, crumpled as it dried
    const strand = ([ax, az], [ux, uz], start, end) => {
      const tone = C(pickR(chance, tones), mottled, chance),
        count = Math.max(2, Math.round((end - start) / STEP[detail])),
        off = (chance() - 0.5) * 2 * strays,
        bend = (chance() - 0.5) * strays,
        rows = [],
        shades = [];
      for (let i = 0; i <= count; i++) {
        const share = i / count,
          along = lerp(start, end, share),
          full = Math.sin(Math.PI * lerp(0.08, 0.92, share)) ** 0.5 * lerp(0.6, 1.25, chance()), // it thins out at both ends
          side = off + bend * Math.sin(share * Math.PI) + (chance() - 0.5) * wide * 0.5;
        rows.push(
          ACROSS.map(across => {
            const out = side + (across * wide * full) / 2,
              [x, z] = [ax + ux * along - uz * out, az + uz * along + ux * out];
            return [x, ground(x, z) + (Math.abs(across) === 1 ? -0.012 : high * full * lerp(0.45, 1.4, chance())), z];
          }),
        );
        shades.push(ACROSS.map(() => dim(tone, lerp(0.72, 1.2, chance()))));
      }
      strands.push([rows, shades]);
      for (let k = (end - start) * shells; k > 0; k--)
        if (chance() < k) {
          const along = lerp(start, end, chance()),
            out = off + (chance() - 0.5) * wide * 2.4, // in the strand or just beside it
            [x, z] = [ax + ux * along - uz * out, az + uz * along + ux * out];
          lying.push([x, ground(x, z), z, lerp(0.03, 0.075, chance()), chance() * TAU]);
        }
    };
    for (const line of lines)
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]],
          far = Math.hypot(b[0] - a[0], b[1] - a[1]),
          way = [(b[0] - a[0]) / far, (b[1] - a[1]) / far];
        for (let from = 0; from < far; ) {
          const to = Math.min(far, from + piece * lerp(0.6, 1.5, chance()));
          if (chance() >= gone && to - from > 0.15) strand(a, way, from, to);
          from = to;
        }
      }
    within(into, stuff, own, builder => {
      for (const [rows, shades] of strands) creasedSheet(builder, rows, shades);
    });
    if (detail < 2)
      for (const [i, [x, y, z, size, turn]] of lying.entries()) {
        const at = TRS(x, y, z, 1, 1, 1, turn);
        fanShell(into, { at: own.at ? new Matrix4().multiplyMatrices(own.at, at) : at, wide: size, ribs: 4, shell, vary: 0.2, detail: 2, seed: seed + i }); // prettier-ignore
      }
    return {};
  },
);

/** The dead fronds round the head of a palm that fell, hung from it down to the ground, however its trunk lies. It has no joints. */
export const deadFronds = definePart(
  'deadFronds',
  {
    count: [11, 1, 60],
    long: [2.8, 0.2, 12, 'm'],
    wide: [0.95, 0.05, 6, 'm'],
    out: [1.3, 0, 12, 'm'], // how far from the joint the middle of each lies
    droops: [0.12, 0, 1, 'radians'], // from the joint outward
    frond: [0x8a7a4a],
    mottled: [0.1, 0, 0.5],
  },
  (into, own) => {
    const { count, long, wide, out, droops, frond, mottled, seed } = own,
      chance = mulberry32(seed),
      at = own.at && new Matrix4().copyPosition(own.at); // upright, whatever way the joint looks
    within(into, 'cloth', { ...own, at }, builder => {
      for (let i = 0; i < count; i++) {
        const angle = ((i + (chance() - 0.5) * 0.7) / count) * TAU,
          far = out * lerp(0.8, 1.15, chance()),
          droop = droops * lerp(0.7, 1.3, chance()),
          takeOff = layFrame(builder, TRS(Math.sin(angle) * far, -far * Math.sin(droop), Math.cos(angle) * far, 1, 1, 1, angle, droop));
        fallenPalmFrond(builder, long * lerp(0.75, 1.1, chance()), wide / 2, C(frond, mottled, chance));
        takeOff();
      }
    });
    return {};
  },
);
