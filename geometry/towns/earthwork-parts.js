/**
 * Earth that was dug, blown up or heaped, as parts that lie on a land's own ground: the bank of an old road, whole or broken into lengths, the rim
 * of a crater, and the dark mouth of a hole where the ground itself is not cut.
 *
 * ```js
 * import { craterRim, earthBank, holeMouth } from 'roamwright/geometry/towns/earthwork-parts.js';
 *
 * earthBank(into, { line: [[0, 0], [60, 20], [140, 10]], runs: [5, 9], gaps: [3, 6], groundAt });
 * craterRim(into, { wide: 7, groundAt });
 * holeMouth(into, { wide: 0.9, deep: 1.7, groundAt });
 * ```
 *
 * @level part
 * @need a bank for a road, a dismantled causeway, the rim of a crater, a pit on ground that is not cut
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { bankRows, ridgeRows } from '../land/earth-rows.js';
import { layEarthRows } from '../land/earth-forms.js';
import { C } from '../builder/primitives.js';
import { standAt, underOf, within } from '../props/craft.js';
import { ringed, unround } from '../props/limb.js';

const GROUND = [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it. Level if not said
  EARTH = 0xa89070;

// Earth of no one brightness: broad patches and fine ones.
function patchy(chance, color) {
  const phases = Array.from({ length: 4 }, () => chance() * TAU);
  return (x, y, z) => {
    const bright =
      1 +
      0.07 * Math.sin(x * 0.31 + z * 0.17 + phases[0]) * Math.sin(z * 0.23 - x * 0.11 + phases[1]) +
      0.06 * Math.sin(x * 1.9 + phases[2]) * Math.sin(z * 2.3 + phases[3]);
    return color.map(value => value * bright);
  };
}

// The rows of a bank with its two ends brought down to the ground, or one would see under it.
function sloped(rows, flank, ground) {
  const end = (row, next) => {
    const [a, b] = [row, next].map(points => [0, 2].map(axis => (points[1][axis] + points[2][axis]) / 2)),
      far = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
      out = [0, 1].map(axis => ((a[axis] - b[axis]) / far) * flank);
    return row.map(([x, , z], i) => {
      const [px, pz] = i === 0 || i === 3 ? [x + out[0] * 0.35, z + out[1] * 0.35] : [x + out[0], z + out[1]];
      return [px, ground(px, pz) - 0.1, pz];
    });
  };
  return [end(rows[0], rows[1]), ...rows, end(rows.at(-1), rows.at(-2))];
}

/**
 * A bank along a line of its own frame, for a road or a dyke: whole, or fallen into lengths with gaps between. Joints: `lengths`, the middle of
 * each length's crown, x along it; `gaps`, places in the gaps, as wide as the bank was, for what was spilled there.
 */
export const earthBank = definePart(
  'earthBank',
  {
    line: [null], // `[[x, z], ...]` metres
    crown: [5, 0.2, 100, 'm'],
    high: [1.6, 0.05, 60, 'm'],
    flank: [3, 0.1, 100, 'm'],
    step: [6, 0.2, 60, 'm'], // from one row of it to the next
    runs: [null], // `[least, most]` steps of a length that still stands; whole, if not said
    gaps: [[3, 6]], // and of a gap
    earth: [EARTH],
    groundAt: GROUND,
  },
  (into, own) => {
    const { line, crown, high, flank, step, runs, gaps, earth, seed } = own;
    if (!(line?.length > 1)) throw new Error('A bank runs along a line of places: `line: [[0, 0], [40, 12]]`');
    const chance = mulberry32(seed),
      ground = underOf(own),
      tone = patchy(chance, C(earth)),
      pick = ([least, most]) => least + Math.floor(chance() * (most - least + 1)),
      points = line.slice(1).flatMap(([bx, bz], k) => {
        const [ax, az] = line[k],
          count = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
        return Array.from({ length: count }, (_, i) => [lerp(ax, bx, i / count), lerp(az, bz, i / count)]);
      }),
      lengths = [],
      open = [];
    points.push(line.at(-1));
    const facing = i => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      return Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    };
    within(into, 'rock', own, builder => {
      for (let from = 0; from < points.length - 1; ) {
        const run = runs ? pick(runs) : points.length,
          stands = points.slice(from, from + run + 1);
        if (stands.length > 1) {
          layEarthRows(builder, sloped(bankRows({ line: stands, ground, crown, height: high, flank }), flank, ground), tone);
          const middle = Math.min(points.length - 1, from + (stands.length >> 1)),
            [x, z] = points[middle];
          lengths.push(standAt(own, [x, ground(x, z) + high, z], stands.length * step, crown, { turn: facing(middle) }));
        }
        from += run;
        const gap = runs ? pick(gaps) : 0;
        for (let i = from + 1; i < Math.min(points.length - 1, from + gap); i++) {
          const [x, z] = points[i];
          open.push(standAt(own, [x, ground(x, z), z], step, crown + flank, { turn: facing(i) }));
        }
        from += gap;
      }
    });
    return { lengths, gaps: open };
  },
);

/** The rim thrown up round a crater: steep and scorched on its inner side, running out over the ground on the other. Joint: `floor`, its middle. */
export const craterRim = definePart(
  'craterRim',
  {
    wide: [6, 0.3, 400, 'm'], // from crest to crest
    high: [0.9, 0.02, 60, 'm'],
    base: [null, 0.05, 200, 'm'], // how far its foot lies to either side of the crest; four fifths of the half of `wide`, if not said
    rough: [0.25, 0, 1],
    earth: [0x9a8a6e],
    scorched: [0x3a3028], // its inner side
    groundAt: GROUND,
  },
  (into, own) => {
    const { wide, high, rough, earth, scorched, detail, seed } = own,
      radius = wide / 2,
      base = own.base ?? radius * 0.8,
      chance = mulberry32(seed),
      ground = underOf(own),
      crest = unround(chance, 0.1, 3),
      count = [56, 40, 20][detail],
      waves = [chance() * TAU, chance() * TAU, chance() * TAU],
      tone = patchy(chance, C(earth)),
      dark = C(scorched),
      line = Array.from({ length: count + 1 }, (_, k) => {
        const a = ((k % count) / count) * TAU,
          out = radius * crest(a);
        return [Math.cos(a) * out, Math.sin(a) * out];
      }),
      noise = (x, z) => {
        const a = Math.atan2(z, x);
        return 0.5 + 0.24 * Math.sin(a * 5 + waves[0]) + 0.16 * Math.sin(a * 11 + waves[1]) + 0.1 * Math.sin(a * 23 + waves[2]);
      };
    within(into, 'rock', own, builder =>
      layEarthRows(builder, ridgeRows({ line, ground, height: high, base, rough, noise, across: detail > 1 ? 3 : 7 }), (x, y, z) => {
        const out = sstep(radius * 0.85, radius * 1.55, Math.hypot(x, z)),
          pale = tone(x, y, z);
        return dark.map((value, i) => lerp(value, pale[i], out));
      }),
    );
    return { floor: standAt(own, [0, ground(0, 0), 0], (radius - base) * 2, (radius - base) * 2) };
  },
);

/**
 * The mouth of a hole on ground that is not cut: a lip of trodden earth and the dark inside it. Long along z where it is `deep`er than wide.
 * Joints: `beside`, the ground at its two long sides, their fronts away from it, for what was thrown out.
 */
export const holeMouth = definePart(
  'holeMouth',
  {
    wide: [0.9, 0.05, 40, 'm'],
    deep: [null, 0.05, 40, 'm'], // from back to front; as wide, if not said
    lip: [0.07, 0.005, 3, 'm'], // how high its edge stands
    round: [0.25, 0, 1], // 0 square at its corners, 1 an oval
    earth: [0x8a7656],
    dark: [0x3e3226],
    groundAt: GROUND,
  },
  (into, own) => {
    const { wide, lip, round, earth, dark, detail, seed } = own,
      deep = own.deep ?? wide,
      chance = mulberry32(seed),
      ground = underOf(own),
      edge = unround(chance, 0.07, 3),
      sides = [24, 16, 8][detail],
      [clay, inside] = [C(earth), C(dark)],
      power = lerp(0.35, 1, round),
      ring = (out, up, color) =>
        Array.from({ length: sides }, (_, k) => {
          const a = (k / sides) * TAU,
            [sin, cos] = [Math.sin(a), Math.cos(a)],
            reach = (extra, half) => half * edge(a) + extra * lip,
            x = Math.sign(cos) * Math.abs(cos) ** power * reach(out, wide / 2),
            z = -Math.sign(sin) * Math.abs(sin) ** power * reach(out, deep / 2);
          return [x, ground(x, z) + up * lip, z, color];
        }),
      // what is dark in it lies a finger over the ground, a wide one a little more, well under its edge, and follows the ground every pace
      middle = clamp((0.012 + 0.01 * Math.max(0, wide - 3)) / lip, 0.05, 0.6),
      paces = Math.max(1, Math.round(Math.min(wide, deep) / 2.4 / [1, 1.5, 3][detail])),
      bright = value => value / Math.max(...clay),
      shade = inside.reduce((sum, value) => sum + bright(value), 0) / clay.reduce((sum, value) => sum + bright(value), 0);
    within(into, 'clay', own, builder => {
      ringed(builder, [ring(4.5, -0.6, 0.92), ring(1.6, 0.75, 1.04), ring(0, 1, 0.98), ring(-1.5, middle, (1 + shade) / 2)], clay);
      const rim = ring(-1.4, middle, 1),
        inward = Array.from({ length: paces }, (_, i) =>
          rim.map(([x, , z]) => {
            const share = 1 - (i + 1) / paces;
            return [x * share, ground(x * share, z * share) + middle * lip, z * share, lerp(0.75, 1, share)];
          }),
        );
      ringed(builder, [rim, ...inward], inside);
    });
    return {
      beside: [1, -1].map(side => standAt(own, [side * (wide / 2 + lip * 3), 0, 0], deep, wide, { turn: (side * Math.PI) / 2 })),
    };
  },
);
