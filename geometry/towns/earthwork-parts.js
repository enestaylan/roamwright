/**
 * Earth that was dug, blown up or heaped, as parts that lie on a land's own ground: the bank of an old road, whole or broken into lengths, the rim
 * of a crater, the burned ground of a blast, a trench between the banks of its own spoil, and the dark mouth of a hole where the ground itself is not cut.
 *
 * ```js
 * import { blastPit, craterRim, dugTrench, earthBank, holeMouth } from 'roamwright/geometry/towns/earthwork-parts.js';
 *
 * earthBank(into, { line: [[0, 0], [60, 20], [140, 10]], runs: [5, 9], gaps: [3, 6], groundAt });
 * craterRim(into, { wide: 7, groundAt });
 * blastPit(into, { wide: 12, groundAt });
 * holeMouth(into, { wide: 0.9, deep: 1.7, groundAt });
 * dugTrench(into, { line: [[-8, 0], [8, 0]], wide: 1.6, spoil: 'right', groundAt });
 * ```
 *
 * @level part
 * @need a bank for a road, a dismantled causeway, the rim of a crater, what a blast has burned, a trench with its spoil, a pit on ground that is not cut
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { bankRows, ridgeRows } from '../land/earth-rows.js';
import { bowlRows } from '../land/round-earth.js';
import { layEarthRows } from '../land/earth-forms.js';
import { C } from '../builder/primitives.js';
import { standAt, underOf, within } from '../props/craft.js';
import { ringed, unround } from '../props/limb.js';

const GROUND = [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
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
      ground = underOf(own, into),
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
      ground = underOf(own, into),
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
      ground = underOf(own, into),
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

// Across a trench from its left foot to its right: metres from its edge as a share of a bank's breadth, or of half its floor, and how high.
const ACROSS = [
  { out: 1, up: 0 },
  { out: 0.62, up: 1 },
  { out: 0.3, up: 0.86 },
  { in: 1, up: 0.3 },
  { in: 0.72, up: 0, dug: true },
];

/**
 * A trench along a line of its own frame, on ground that is not cut: a dark floor at the ground's height between the banks of what was dug out of
 * it, which are high enough to hide that it is not deep. Joints: `floor`, its middle, `wide` its breadth and x along it; `front` and `back`, the
 * outer feet of its two banks there.
 */
export const dugTrench = definePart(
  'dugTrench',
  {
    line: [null], // `[[x, z], ...]` metres
    wide: [1.6, 0.2, 30, 'm'], // its floor
    bank: [1.1, 0.1, 20, 'm'], // the breadth of a bank
    high: [0.45, 0.05, 8, 'm'],
    spoil: ['both'], // or `left`, `right`: where what was dug lies, as one goes along the line; the other side has a low lip
    step: [2, 0.2, 40, 'm'],
    rough: [0.3, 0, 1], // how uneven its banks are
    earth: [EARTH],
    dark: [0x4c4032], // its floor, in its own shadow
    groundAt: GROUND,
  },
  (into, own) => {
    const { line, wide, bank, high, spoil, step, rough, earth, dark, seed } = own;
    if (!(line?.length > 1)) throw new Error('A trench runs along a line of places: `line: [[0, 0], [12, 3]]`');
    const chance = mulberry32(seed),
      ground = underOf(own, into),
      [lit, deep] = [patchy(chance, C(earth)), patchy(chance, C(dark))],
      heaped = side => (spoil === 'both' || side < 0 === (spoil === 'left') ? high : high * 0.3),
      points = line.slice(1).flatMap(([bx, bz], k) => {
        const [ax, az] = line[k],
          count = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
        return Array.from({ length: count }, (_, i) => [lerp(ax, bx, i / count), lerp(az, bz, i / count)]);
      });
    points.push(line.at(-1));
    const ways = points.map((_, i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
        far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / far, (b[1] - a[1]) / far];
    });
    const rows = points.map(([x, z], i) => {
      const [ex, ez] = ways[i],
        ends = i === 0 || i === points.length - 1 ? 0.25 : 1,
        place = (across, up) => {
          const [px, pz] = [x - ez * across, z + ex * across];
          return [px, ground(px, pz) + up, pz];
        },
        half = side =>
          ACROSS.map(at => {
            const off = at.dug ? 1 : 1 + rough * (chance() - 0.5),
              across = at.in ? (wide / 2) * at.in : wide / 2 + bank * at.out * off;
            return place(side * across, at.out === 1 ? -0.08 : 0.02 + heaped(side) * at.up * off * ends);
          });
      return [...half(-1), ...half(1).reverse()];
    });
    const floor = ACROSS.length - 1,
      tone = (x, y, z, across) => (across === floor || across === floor + 1 ? deep(x, y, z) : lit(x, y, z));
    within(into, 'rock', own, builder => layEarthRows(builder, rows, tone));
    const middle = points.length >> 1,
      [x, z] = points[middle],
      [ex, ez] = ways[middle],
      long = points.slice(1).reduce((sum, [bx, bz], i) => sum + Math.hypot(bx - points[i][0], bz - points[i][1]), 0),
      turn = Math.atan2(-ez, ex),
      stands = across => {
        const [px, pz] = [x - ez * across, z + ex * across];
        return standAt(own, [px, ground(px, pz), pz], long, wide, { turn });
      };
    return { floor: stands(0), front: stands(wide / 2 + bank), back: stands(-wide / 2 - bank) };
  },
);

// A blast's pit from its middle out: the share of its radius, how high over the ground as a share of `high`, how far its colour has gone from soot to
// earth.
const PIT = [
  [0, 1, 0],
  [0.22, 0.94, 0.06],
  [0.48, 0.82, 0.22],
  [0.76, 0.6, 0.52],
  [1.04, 0.3, 0.85],
  [1.24, -1.05, 1],
];

/**
 * What a blast has burned on ground that is not cut: black at its middle, over churned earth, to the ground's own at its ragged edge, which goes under it. A
 * hand's breadth high, for the ground's mesh is under it. Its joint is `middle`, `wide` its breadth.
 */
export const blastPit = definePart(
  'blastPit',
  {
    wide: [12, 0.3, 400, 'm'],
    high: [0.17, 0.01, 4, 'm'],
    earth: [0xa48e6c],
    scorched: [0x362c22],
    groundAt: GROUND,
  },
  (into, own) => {
    const { wide, high, earth, scorched, seed } = own,
      chance = mulberry32(seed),
      [soot, land] = [C(scorched), C(earth)],
      tones = PIT.map(([, , share]) => soot.map((value, k) => lerp(value, land[k], share))),
      [[, middle], ...rings] = PIT.map(([share, up]) => [share, up * high]),
      rows = bowlRows({ x: 0, z: 0, wide: wide / 2, ground: underOf(own, into), rings, middle, chance }),
      shade = patchy(chance, [1, 1, 1]);
    within(into, 'rock', own, builder =>
      layEarthRows(builder, rows, (x, y, z, ring) => shade(x, y, z).map((bright, k) => bright * tones[ring][k])),
    );
    return { middle: standAt(own, [0, 0, 0], wide, wide) };
  },
);
