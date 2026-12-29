/**
 * What lies and hangs about where many are cooked for: a rail of ladles, a rack of knives, a board with something cut on it, dishes in a pile, glasses in a
 * rack, a stand with salt and napkins, a card that tells a price. Each stands upright at its joint, x across and its front to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { dishPile, hookRail } from 'roamwright/geometry/props/cookware-parts.js';
 *
 * const into = new GeometryBuilder();
 * dishPile(into, { count: 30, wide: 0.24 }); // plates
 * hookRail(into, { wide: 0.8, tools: ['pan', 'pan', 'whisk'] }); // its joint is on the wall
 * ```
 *
 * @level part
 * @need ladles on a rail, knives on a rack, a chopping board, a pile of plates, a rack of glasses, bottles on a shelf, salt and napkins, a price card
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { UNDER, standAt, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { letterRow } from './stroke-letters.js';
import { turned, turnedAt } from './turned.js';

const CHINA = 0xe6e4dc,
  BEECHWOOD = 0xc39a68,
  LYING = new Matrix4().makeRotationX(Math.PI / 2); // what is turned looks to the front

// A thin blade seen from both its sides: its outline in a plane, `[across, along]` metres, laid by `put`, which looks to `normal`.
function thinBlade(builder, outline, put, normal, color) {
  const corners = outline.map(point => put(...point));
  for (const side of [1, -1])
    for (let i = 1; i + 1 < corners.length; i++) {
      const [b, c] = side > 0 ? [corners[i], corners[i + 1]] : [corners[i + 1], corners[i]];
      for (const at of [corners[0], b, c]) builder.raw(...at, ...normal.map(value => value * side), ...color);
    }
}
// A cook's knife: its back straight, its edge drawn in to the point.
const BLADE = [[-0.5, 0], [0.5, 0], [0.5, 0.55], [0.2, 0.86], [-0.5, 1]]; // prettier-ignore

// What hangs from a hook, from its loop down, `long` metres: each takes the bench of its metal and where it hangs.
const TOOLS = {
  ladle({ tube, metal, builder }, [x, y, z], long, detail) {
    tube([[x, y, z], [x, y - long * 0.8, z]], { thick: 0.008 }); // prettier-ignore
    turnedAt(builder, [x, y - long, z + 0.03], [[0.012, 0], [0.036, 0.014], [0.046, 0.045], [0.04, 0.045], [0.03, 0.018], [0, 0.012]], { sides: detail ? 6 : 12 }, metal); // prettier-ignore
  },
  skimmer({ tube, metal, builder }, [x, y, z], long, detail) {
    tube([[x, y, z], [x, y - long * 0.75, z]], { thick: 0.008 }); // prettier-ignore
    const lies = LYING.clone().setPosition(x, y - long * 0.87, z);
    turnedAt(builder, lies, [[0.055, 0], [0.058, 0.004], [0.05, 0.006], [0, 0.002]], { sides: detail ? 7 : 14 }, metal); // prettier-ignore
  },
  turner({ tube, plate }, [x, y, z], long) {
    tube([[x, y, z], [x, y - long * 0.66, z]], { thick: 0.009 }); // prettier-ignore
    plate([x, y - long * 0.64, z], [x, y - long, z], 0.075, 0.003);
  },
  whisk({ tube }, [x, y, z], long, detail) {
    tube([[x, y, z], [x, y - long * 0.45, z]], { thick: 0.016 }); // prettier-ignore
    for (const [wide, deep] of detail
      ? [[1, 0]]
      : [
          [1, 0],
          [0.7, 0.7],
          [0, 1],
          [-0.7, 0.7],
        ]) {
      // prettier-ignore
      const at = (far, down) => [x + wide * far, y - long * down, z + deep * far];
      tube([at(0.006, 0.45), at(0.034, 0.75), at(0.022, 0.97), at(-0.022, 0.97), at(-0.034, 0.75), at(-0.006, 0.45)], { thick: 0.0028 });
    }
  },
  pan({ plate, metal, builder }, [x, y, z], long, detail) {
    const wide = long * 0.3;
    plate([x, y, z], [x, y - long + wide * 1.9, z], 0.024, 0.008);
    const lies = LYING.clone().setPosition(x, y - long + wide, z - 0.02);
    turnedAt(builder, lies, [[wide * 0.8, 0], [wide, 0.045], [wide * 0.96, 0.045], [wide * 0.78, 0.006], [0, 0.006]], { sides: detail ? 10 : 22 }, metal.map(value => value * 0.45)); // prettier-ignore
  },
};

/** A rail on a wall, or under a hood, with ladles, whisks and pans on its hooks. Its joint is on the wall, at the rail. Joints: `hooks`. */
export const hookRail = definePart(
  'hookRail',
  {
    wide: [1.2, 0.1, 12, 'm'],
    out: [0.06, 0.01, 0.6, 'm'], // how far the rail stands off the wall
    every: [0.13, 0.03, 1, 'm'], // from one hook to the next
    tools: [['ladle', 'skimmer', 'ladle', 'turner', 'whisk', null]], // from the left, and again; null for an empty hook
    long: [0.36, 0.05, 1.5, 'm'], // how far down they hang, more or less
    color: [STEEL],
  },
  (into, own) => {
    const { wide, out, every, tools, long, color, detail } = own,
      count = Math.max(1, Math.floor((wide - 0.06) / every)),
      hooks = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * every);
    for (const name of tools)
      if (name && !TOOLS[name]) throw new Error(`There is no tool "${name}". There are ${Object.keys(TOOLS).join(', ')}.`);
    within(into, 'polished', own, builder => {
      const bench = { ...metalBench(builder, own, color), builder, metal: C(color) };
      bench.tube([[-wide / 2, 0, 0], [-wide / 2, 0, out], [wide / 2, 0, out], [wide / 2, 0, 0]], { thick: 0.014, bend: 0.02, sunk: true }); // prettier-ignore
      hooks.forEach((x, i) => {
        if (!detail) bench.tube([[x, 0.012, out], [x, -0.03, out + 0.014], [x, -0.035, out + 0.03], [x, -0.015, out + 0.034]], { thick: 0.004 }); // prettier-ignore
        const name = tools[i % tools.length];
        if (name && detail < 2) TOOLS[name](bench, [x, -0.02, out + 0.022], long * (0.86 + 0.28 * bench.chance()), detail);
      });
    });
    return { hooks: hooks.map(x => standAt(own, [x, -0.035, out + 0.03])) };
  },
);

/** Knives held by a strip on a wall, their points up. Its joint is on the wall, behind the strip. Joint: `strip`. */
export const knifeRack = definePart(
  'knifeRack',
  {
    wide: [0.5, 0.1, 4, 'm'],
    knives: [6, 0, 60],
    long: [0.34, 0.08, 1.5, 'm'], // the longest, from end to end
    of: ['wood'], // the strip
    color: [BEECHWOOD],
    grip: [RUBBER],
    metal: [STEEL],
  },
  (into, own) => {
    const { wide, knives, long, of, color, grip, metal, detail } = own,
      each = wide / Math.max(1, knives),
      front = 0.022;
    within(into, of, own, builder => metalBench(builder, own, color).casing([-wide / 2, -0.025, 0], [wide / 2, 0.025, front]));
    const sizes = [1, 0.8, 0.92, 0.62, 0.86, 0.7],
      drawn = Array.from({ length: detail > 1 ? 0 : knives }, (_, i) => [(i + 0.5) * each - wide / 2, long * sizes[i % sizes.length]]);
    within(into, 'polished', own, builder => {
      for (const [x, size] of drawn)
        thinBlade(builder, BLADE, (u, v) => [x + u * size * 0.14, v * size * 0.62 - 0.045, front + 0.002], [0, 0, 1], C(metal));
    });
    within(into, 'cloth', own, builder => {
      const { plate } = metalBench(builder, own, grip);
      for (const [x, size] of drawn) plate([x, -0.045, front + 0.004], [x, -0.045 - size * 0.38, front + 0.004], 0.026, 0.018);
    });
    return { strip: standAt(own, [0, 0, front], wide) };
  },
);

/** A board to cut on, a knife on it and what has been cut in a heap. Joint: `top`. */
export const choppingBoard = definePart(
  'choppingBoard',
  {
    wide: [0.5, 0.1, 2, 'm'],
    deep: [0.32, 0.08, 1.2, 'm'],
    thick: [0.022, 0.004, 0.2, 'm'],
    of: ['cloth'], // moulded, matt; 'wood' for a board of wood
    color: [0xd9dcd6],
    knife: [true],
    cut: [[0xc23b22, 0x5f8f3a]], // the colours of the heaps on it, from the left; an empty list for none
    bits: [22, 0, 300], // in each heap
    bit: [0.016, 0.002, 0.1, 'm'],
  },
  (into, own) => {
    const { wide, deep, thick, of, color, knife, cut, bits, bit, detail } = own;
    within(into, of, own, builder => metalBench(builder, own, color).casing([-wide / 2, 0, -deep / 2], [wide / 2, thick, deep / 2]));
    if (knife && detail < 2) {
      const [x, z] = [wide * 0.3, deep * 0.05];
      within(into, 'polished', own, builder =>
        thinBlade(builder, BLADE, (u, v) => [x + u * 0.042 - v * 0.03, thick + 0.004, z - v * deep * 0.52], [0, 1, 0], C(STEEL)),
      );
      within(into, 'cloth', own, builder =>
        metalBench(builder, own, RUBBER).plate([x, thick + 0.01, z], [x + 0.015, thick + 0.01, z + deep * 0.34], 0.026, 0.018),
      );
    }
    if (detail < 2)
      within(into, 'cloth', own, builder =>
        cut.forEach((shade, heap) => {
          const { chance, casing } = metalBench(builder, { ...own, seed: own.seed + heap }, shade),
            middle = -wide * 0.36 + (heap * wide * 0.5) / Math.max(1, cut.length - 0.5);
          for (let i = 0; i < (detail ? bits / 3 : bits); i++) {
            const far = Math.sqrt(chance()) * Math.min(wide, deep) * 0.2,
              angle = chance() * 6.283,
              [x, z] = [middle + Math.cos(angle) * far, Math.sin(angle) * far * 1.3],
              y = thick + Math.max(0, 1 - far / (deep * 0.2)) * bit * 1.4 * chance(),
              half = bit * (0.35 + 0.3 * chance());
            casing([x - half, y, z - half], [x + half, y + bit * 0.8, z + half], { ease: 0, tone: 0.8 + 0.4 * chance() });
          }
        }),
      );
    return { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);

/** Dishes one in the other, all of one shape, in piles side by side. Joints: `tops`, the floor of the uppermost of each pile. */
export const dishPile = definePart(
  'dishPile',
  {
    wide: [0.24, 0.03, 1, 'm'], // across one dish
    high: [0.03, 0.004, 0.5, 'm'], // one dish
    count: [20, 1, 100],
    pitch: [0.009, 0.001, 0.2, 'm'], // from one to the next
    foot: [0.58, 0.1, 1, 'times'], // how wide it stands beside its rim
    piles: [1, 1, 30],
    gap: [0.02, 0, 1, 'm'],
    of: ['polished'],
    color: [CHINA],
    band: [null], // a coloured rim
  },
  (into, own) => {
    const { wide, high, count, pitch, foot, piles, gap, of, color, band, detail, seed } = own,
      radius = wide / 2,
      middles = Array.from({ length: piles }, (_, i) => (i - (piles - 1) / 2) * (wide + gap)),
      heights = middles.map((_, i) => Math.max(1, Math.round(count * (1 - 0.35 * ((seed * 7 + i * 5) % 9) * 0.125)))); // no two piles alike
    within(into, of, own, builder =>
      middles.forEach((x, i) => {
        const top = high + (heights[i] - 1) * pitch,
          steps = Math.min(heights[i], [16, 4, 2][detail]), // of a high pile some edges stand for all
          edges = Array.from({ length: steps }, (_, k) => {
            const y = high + (steps > 1 ? (k / (steps - 1)) * (top - high) : 0);
            return [[radius * 0.94, y - pitch * 0.6, 0.62], [radius, y]]; // prettier-ignore
          }).flat(),
          floor = top - high * 0.72;
        turned(
          builder,
          [[radius * foot, 0, 0.6], ...edges, [radius * 0.95, top], [radius * foot, floor, 0.94], [0, floor, 0.96]],
          { sides: [22, 12, 8][detail], at: [x, 0, 0] },
          C(color),
        );
        if (band !== null && !detail)
          turned(builder, [[radius * 1.002, top], [radius * 0.94, top + 0.0006]], { sides: 22, at: [x, 0, 0] }, C(band)); // prettier-ignore
      }),
    );
    return { tops: middles.map((x, i) => standAt(own, [x, high * 0.28 + (heights[i] - 1) * pitch, 0], wide * foot, wide * foot)) };
  },
);

/** Glasses upside down in a rack with a cell for each, the racks one on the other. Joint: `top`. */
export const glassRack = definePart(
  'glassRack',
  {
    wide: [0.5, 0.1, 1.5, 'm'],
    deep: [0.5, 0.1, 1.5, 'm'],
    high: [0.13, 0.03, 0.6, 'm'], // one rack
    across: [6, 1, 20],
    down: [6, 1, 20],
    racks: [1, 1, 12],
    glass: [0.115, 0.02, 0.6, 'm'], // how high one is
    gone: [0.2, 0, 1], // the share of the cells that are empty
    clear: [0xd6e3e3],
    color: [0x3d6f9c],
  },
  (into, own) => {
    const { wide, deep, high, across, down, racks, glass, gone, clear, color, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      wall = 0.012,
      base = (racks - 1) * high;
    within(into, 'cloth', own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (let i = 0; i < racks; i++) {
        const y = i * high;
        for (const [low, up] of [
          [0, 0.24],
          [0.7, 0.97],
        ]) {
          // prettier-ignore
          for (const s of [-1, 1]) {
            casing([-x, y + low * high, s * z - wall / 2], [x, y + up * high, s * z + wall / 2]);
            casing([s * x - wall / 2, y + low * high, -z], [s * x + wall / 2, y + up * high, z]);
          }
        }
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) casing([sx * x - 0.02, y, sz * z - 0.02], [sx * x + 0.02, y + high * 0.97, sz * z + 0.02]); // prettier-ignore
      }
      if (detail > 1) return;
      casing([-x, base, -z], [x, base + 0.008, z], { against: UNDER });
      if (detail) return;
      for (let i = 1; i < across; i++) casing([-x + (i * wide) / across - 0.002, base + high * 0.6, -z], [-x + (i * wide) / across + 0.002, base + high * 0.7, z], { ease: 0 }); // prettier-ignore
      for (let i = 1; i < down; i++) casing([-x, base + high * 0.6, -z + (i * deep) / down - 0.002], [x, base + high * 0.7, -z + (i * deep) / down + 0.002], { ease: 0 }); // prettier-ignore
    });
    if (detail < 2)
      within(into, 'clear', own, builder => {
        const { chance } = metalBench(builder, own, clear),
          radius = Math.min(wide / across, deep / down) * 0.4;
        for (let i = 0; i < across * down; i++) {
          if (chance() < gone) continue;
          const at = [-x + ((i % across) + 0.5) * (wide / across), base + 0.008, -z + (Math.floor(i / across) + 0.5) * (deep / down)];
          turned(builder, [[radius, 0], [radius * 0.82, glass], [0, glass]], { sides: detail ? 5 : 9, at }, C(clear)); // prettier-ignore
        }
      });
    return { top: standAt(own, [0, racks * high, 0], wide, deep) };
  },
);

/** Bottles, and cans two high, in rows on a shelf, each kind beside the next. It stands on a shelf's joint and takes the room that has. Joint: `front`. */
export const bottleRows = definePart(
  'bottleRows',
  {
    wide: [null, 0.05, 20, 'm'],
    deep: [null, 0.03, 2, 'm'],
    high: [0.24, 0.05, 1, 'm'], // the tallest bottle, if the shelf has room for it
    each: [0.068, 0.02, 0.5, 'm'], // across one
    run: [3, 1, 40], // how many of a kind stand side by side
    rows: [2, 1, 12], // one behind the other
    gone: [0.12, 0, 1],
    canned: [0.35, 0, 1], // the share of the kinds that are cans
    of: ['polished'],
    colors: [[0xb3202c, 0x1f7a4a, 0xe08a1e, 0x2a5da8, 0xd9e2e4, 0x3a2016]],
  },
  (into, own) => {
    const { fits, each, run, rows, gone, canned, of, colors, detail, seed } = own,
      wide = own.wide ?? fits?.wide ?? 1,
      deep = own.deep ?? fits?.deep ?? 0.3,
      high = Math.min(own.high, (fits?.high ?? Infinity) - 0.02),
      count = Math.floor(wide / (each * 1.08)),
      radius = each / 2,
      sides = [9, 6, 4][detail];
    if (detail < 2 && high > each)
      within(into, of, own, builder => {
        const { chance } = metalBench(builder, own, STEEL),
          first = seed % colors.length;
        for (let i = 0; i < count; i++) {
          const kind = Math.floor(i / run),
            shade = C(colors[(first + kind) % colors.length]),
            lid = Math.min(1.4, 1 / Math.max(...shade)), // bare metal, brighter than the paint, and never past white
            isCan = ((kind * 37 + seed) % 100) / 100 < canned,
            tall = isCan ? Math.min(high, 0.12) : high * (0.82 + 0.18 * (((kind * 53 + seed) % 10) / 10)),
            x = (i - (count - 1) / 2) * each * 1.08;
          if (chance() < gone) continue; // the front one is taken, and all behind it have been moved up or are gone too
          for (let row = 0; row < (detail ? 1 : rows); row++) {
            const z = deep / 2 - radius - row * each * 1.1;
            if (z < -deep / 2 + radius) break;
            for (let level = 0; level < (isCan && tall * 2 < high ? 2 : 1); level++) {
              const profile = isCan
                ? [[radius * 0.86, 0, 0.8], [radius * 0.94, tall * 0.05], [radius * 0.94, tall * 0.93], [radius * 0.78, tall, lid], [0, tall, lid * 0.93]] // prettier-ignore
                : [[radius * 0.94, 0, 0.7], [radius * 0.94, tall * 0.6], [radius * 0.36, tall * 0.84], [radius * 0.36, tall], [0, tall]]; // prettier-ignore
              turned(builder, profile, { sides, at: [x, level * tall, z] }, shade);
            }
          }
        }
      });
    return { front: standAt(own, [0, 0, deep / 2], wide) };
  },
);

/** A small stand with a handle, for what is wanted at every table. Joints: `places`, from the left, `back`, the room behind them, and `floor`, all of it. */
export const caddy = definePart(
  'caddy',
  {
    wide: [0.2, 0.05, 1, 'm'],
    deep: [0.13, 0.04, 0.6, 'm'],
    high: [0.16, 0, 0.8, 'm'], // of the handle; 0 for none
    rim: [0.018, 0.002, 0.2, 'm'],
    places: [3, 1, 12],
    of: ['polished'],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, rim, places, of, color } = own,
      [x, z] = [wide / 2, deep / 2],
      floor = 0.004;
    within(into, of, own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      casing([-x, 0, -z], [x, floor, z]);
      for (const s of [-1, 1]) {
        casing([-x, floor, s * z - 0.0015], [x, rim, s * z + 0.0015], { against: UNDER });
        casing([s * x - 0.0015, floor, -z], [s * x + 0.0015, rim, z], { against: UNDER });
      }
      if (high) tube([[-x * 0.3, 0, 0], [-x * 0.3, high, 0], [x * 0.3, high, 0], [x * 0.3, 0, 0]], { thick: 0.006, bend: 0.02 }); // prettier-ignore
    });
    const each = wide / places;
    return {
      places: Array.from({ length: places }, (_, i) => standAt(own, [(i + 0.5) * each - x, floor, z * 0.5], each * 0.8, z * 0.8)),
      back: standAt(own, [0, floor, -z * 0.5], wide * 0.9, z * 0.8),
      floor: standAt(own, [0, floor, 0], wide * 0.94, deep * 0.94),
    };
  },
);

/** A box of paper napkins, the next one standing out of it. Joint: `top`. */
export const napkinBox = definePart(
  'napkinBox',
  {
    wide: [0.13, 0.03, 0.6, 'm'],
    deep: [0.09, 0.02, 0.4, 'm'],
    high: [0.1, 0.02, 0.5, 'm'],
    of: ['polished'],
    color: [STEEL],
    paper: [0xf2f0ea],
  },
  (into, own) => {
    const { wide, deep, high, of, color, paper, detail } = own;
    within(into, of, own, builder => metalBench(builder, own, color).casing([-wide / 2, 0, -deep / 2], [wide / 2, high, deep / 2]));
    if (detail < 2)
      within(into, 'cloth', own, builder => {
        const { plate, casing } = metalBench(builder, own, paper);
        casing([-wide * 0.36, high, -deep * 0.12], [wide * 0.36, high + 0.0015, deep * 0.12], { ease: 0, tone: 0.5 });
        plate([0, high, 0], [wide * 0.04, high + wide * 0.3, deep * 0.16], wide * 0.52, 0.0012, { ease: 0 });
      });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A folded card that stands and tells a name or a price on its front. Joint: `face`. */
export const standingCard = definePart(
  'standingCard',
  {
    wide: [0.12, 0.02, 1.5, 'm'],
    high: [0.08, 0.02, 2, 'm'],
    lean: [0.3, 0.02, 0.8, 'radians'],
    text: ['MENU'], // rows parted by \n
    color: [0xf4f1e8],
    ink: [0x23282c],
  },
  (into, own) => {
    const { wide, high, lean, text, color, ink, detail } = own,
      foot = high * Math.sin(lean),
      top = high * Math.cos(lean),
      rows = text.split('\n').length;
    within(into, 'cloth', own, builder => {
      const { plate } = metalBench(builder, own, color);
      for (const s of [-1, 1]) plate([0, 0, s * foot], [0, top, 0], wide, 0.0015, { ease: 0 });
    });
    const at = standAt(own, [0, top * 0.5, foot * 0.5 + 0.001]).at.multiply(new Matrix4().makeRotationX(-lean));
    if (detail < 2) {
      const size = Math.min((high * 0.62) / (rows * 1.5), high * 0.3),
        first = at.clone().multiply(new Matrix4().makeTranslation(0, (size * 1.5 * (rows - 1)) / 2 - size / 2, 0));
      letterRow(into, { at: first, bone: own.bone, text, high: size, fit: wide * 0.86, color: ink, detail });
    }
    return { face: { at, wide, deep: high, bone: own.bone } };
  },
);
