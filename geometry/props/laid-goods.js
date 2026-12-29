/**
 * Goods that lie: fruit heaped in crates that lean to whoever buys, loaves in a basket, fish on ice, packs in a freezer; and the stands they lie on.
 *
 * ```js
 * import { layGoods, leaningBeds } from 'roamwright/geometry/props/laid-goods.js';
 *
 * const LEMONS = { form: 'ball', wide: 0.062, high: 0.07, deep: 0.058, color: 0xe6c02f },
 *   APPLES = { form: 'ball', wide: 0.075, high: 0.073, deep: 0.07, color: 0xb3261e };
 * const { beds } = leaningBeds(into, { wide: 2.4, rows: 2 });
 * beds.forEach((bed, i) => layGoods(into, { at: bed.at, fits: bed, goods: [LEMONS, APPLES], seed: i }));
 * ```
 *
 * @level part
 * @need a stand of fruit and vegetables, a bed of ice with fish, a pile of goods on a pallet
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { STOCK_FORMS } from './stock-forms.js';
import { tellRow } from './stock-rows.js';
import { turned } from './turned.js';
import { writeShared } from './shared-corners.js';

const LYING = new Matrix4().makeRotationX(-Math.PI / 2), // what is a row's front looks up, and its height goes to the back
  rangeOf = range => (Array.isArray(range) ? range : [range, range]);

/**
 * Goods lying side by side on a bed, some deep. It stands on a joint that has the bed's breadth and depth; of several kinds each bed has the next, or, told `each`, one bed has them beside each other. Joint: none.
 */
export const layGoods = definePart(
  'layGoods',
  {
    wide: [null, 0.05, 40, 'm'],
    deep: [null, 0.05, 6, 'm'],
    goods: [[{ form: 'ball', wide: 0.075, high: 0.075, deep: 0.07, color: 0xc94a2c }]], // rows as `GOODS` has them: `wide` across the bed, `high` up along it, `deep` upwards
    piled: [2, 1, 12], // how many over each other
    each: [null, 0.1, 10, 'm'], // the breadth of one kind, where a bed has several
    full: [1, 0, 1],
  },
  (into, own) => {
    const wide = own.wide ?? own.fits?.wide ?? 0.6,
      deep = own.deep ?? own.fits?.deep ?? 0.4,
      kinds = [own.goods].flat(),
      many = own.each ? Math.max(1, Math.round(wide / own.each)) : 1;
    for (let i = 0; i < many; i++) {
      const aside = new Matrix4().makeTranslation(((i + 0.5) / many - 0.5) * wide, 0, 0);
      layKind(into, { ...own, at: own.at ? own.at.clone().multiply(aside) : aside, seed: own.seed + i }, [wide / many - (many > 1 ? 0.03 : 0), deep], kinds); // prettier-ignore
    }
    return {};
  },
);

// One kind on its part of a bed: the one whose turn it is.
function layKind(into, own, [wide, deep], kinds) {
  const { fits, piled, full, seed, detail } = own,
    kind = kinds[seed % kinds.length],
    chance = mulberry32(seed),
    between = range => rangeOf(range)[0] + (rangeOf(range)[1] - rangeOf(range)[0]) * chance(),
    size = [between(kind.wide), between(kind.high), between(kind.deep)],
    gap = kind.gap ?? 0.003,
    count = [
      Math.max(1, Math.floor(wide / (size[0] + gap))),
      Math.max(1, Math.floor(deep / size[1])),
      Math.max(1, Math.min(piled, kind.layers ?? piled)),
    ],
    long = count[1] * size[1],
    tall = count[2] * (size[2] + gap),
    label = kind.labels ? kind.labels[Math.floor(chance() * kind.labels.length)] : undefined;
  if (into.stock) {
    tellRow(into, own, {
      ...{ form: kind.form, label, size, count, gap, full, seed, lit: fits?.lit },
      ...{ color: kind.color ?? 0xc94a2c, lid: kind.lid ?? 0xd4d6d6, gloss: kind.gloss ?? 0.4 },
      place: new Matrix4().makeTranslation(0, tall, long / 2).multiply(LYING),
    });
    return;
  }
  // nobody paints them: the upmost are there, plain
  within(into, 'cloth', own, builder => {
    const color = C(kind.color ?? 0xc94a2c);
    builder.box(
      0,
      0,
      0,
      count[0] * (size[0] + gap),
      tall - size[2] * 0.56,
      long,
      color.map(value => value * 0.4),
    );
    if (detail > 1) return;
    const { line } = STOCK_FORMS[kind.form],
      half = Math.max(...line.map(each => each[1]));
    for (let k = 0; k < count[1]; k++)
      for (let j = 0; j < count[0]; j++) {
        const x = (j + 0.5 - count[0] / 2) * (size[0] + gap);
        turned(
          builder,
          [[0, 0], [half * 0.45, size[2] * 0.12], [half * 0.5, size[2] * 0.5], [half * 0.34, size[2] * 0.86], [0, size[2]]].map(([r, y]) => [r * size[0], y, 1]), // prettier-ignore
          { sides: 6, at: [x, tall - size[2], long / 2 - (k + 0.5) * size[1]] },
          color.map(value => value * (0.88 + 0.24 * chance())),
        );
      }
  });
}

/**
 * A stand whose crates lean to the front in steps, to one side or to both. Joints: `beds`, the floor of each crate, x across it and z down to its front; `boards`, one long bed a step; `head`, the edge over its back, for
 * a sign.
 */
export const leaningBeds = definePart(
  'leaningBeds',
  {
    wide: [2.4, 0.4, 20, 'm'],
    deep: [0.62, 0.2, 2, 'm'], // of one step's crates, along the slope
    rows: [2, 1, 5], // steps
    low: [0.42, 0.1, 1.2, 'm'], // the height of its front edge
    lean: [0.3, 0, 1, 'radians'],
    step: [0.26, 0, 1, 'm'], // from one step up to the next
    crate: [0.6, 0.2, 3, 'm'], // the breadth of one
    rim: [0.13, 0.03, 0.5, 'm'], // the height of its sides
    sides: [1, 1, 2],
    wood: [0x9a7650],
    crateColor: [0x2f3a33],
    frame: [0x34383a],
    wear: [0.3, 0, 1],
  },
  (into, own) => {
    const { wide, deep, rows, low, lean, step, crate, rim, sides, wood, crateColor, frame, detail } = own,
      many = Math.max(1, Math.round(wide / crate)),
      each = wide / many,
      [cos, sin] = [Math.cos(lean), Math.sin(lean)],
      flat = deep * cos,
      ways = sides === 2 ? [1, -1] : [1],
      total = rows * flat,
      back = low + (rows - 1) * step + deep * sin,
      beds = [],
      boards = [];
    const frameOf = (way, row) => {
      // the middle of a step's bed, in the stand's frame: its back is at z 0 where the stand has two sides
      const z = (sides === 2 ? total : total / 2) - (row + 0.5) * flat,
        y = low + row * step + (deep / 2) * sin;
      return new Matrix4().makeRotationY(way < 0 ? Math.PI : 0).multiply(new Matrix4().makeTranslation(0, y, z)).multiply(new Matrix4().makeRotationX(lean)); // prettier-ignore
    };
    for (const way of ways) {
      within(into, 'wood', own, builder => {
        const { board } = joinersBench(builder, own, wood),
          s = way,
          front = s * (sides === 2 ? total : total / 2);
        board([0, 0.1, front - s * 0.03], [0, low + 0.02, front - s * 0.03], wide, 0.024, { step: Infinity });
      });
      for (let row = 0; row < rows; row++) {
        const at = frameOf(way, row),
          home = own.at ? own.at.clone().multiply(at) : at;
        within(into, 'cloth', { ...own, at: home }, builder => {
          const { casing } = metalBench(builder, own, crateColor),
            open = { ease: 0 };
          for (let i = 0; i < many; i++) {
            const [a, b] = [-wide / 2 + i * each + 0.008, -wide / 2 + (i + 1) * each - 0.008];
            casing([a, 0, -deep / 2 + 0.008], [b, 0.014, deep / 2 - 0.008], { ...open, tone: 0.7 });
            for (const [from, to] of [[a, a + 0.012], [b - 0.012, b]]) casing([from, 0.014, -deep / 2 + 0.008], [to, rim, deep / 2 - 0.008], open); // prettier-ignore
            for (const [from, to] of [[-deep / 2 + 0.008, -deep / 2 + 0.02], [deep / 2 - 0.02, deep / 2 - 0.008]]) casing([a + 0.012, 0.014, from], [b - 0.012, rim, to], open); // prettier-ignore
            beds.push(standAt({ ...own, at: home }, [(a + b) / 2, 0.014, 0], each - 0.05, deep - 0.05, { high: rim }));
          }
        });
        boards.push(standAt({ ...own, at: home }, [0, 0.014, 0], wide - 0.04, deep - 0.05, { high: rim }));
      }
    }
    within(into, 'iron', own, builder => {
      const { casing, plate } = metalBench(builder, own, frame),
        [front, rear] = sides === 2 ? [total, -total] : [total / 2, -total / 2],
        posts = Math.max(2, Math.ceil(wide / 1.2) + 1);
      casing([-wide / 2 + 0.03, 0, rear + 0.05], [wide / 2 - 0.03, 0.1, front - 0.05], { tone: 0.6 });
      if (sides === 1) casing([-wide / 2, 0.1, rear - 0.02], [wide / 2, back + rim, rear], {});
      for (const s of [-1, 1])
        for (const way of ways)
          for (let row = 0; row < rows; row++) {
            // boards that close its ends, each up to the front edge of its step
            const [z0, z1] = [0, 1].map(
              more => way * ((sides === 2 ? total : total / 2) - 0.03 - Math.min(total - 0.06, (row + more) * flat)),
            );
            casing([Math.min(s * (wide / 2 - 0.035), s * (wide / 2 - 0.05)), 0.1, Math.min(z0, z1)], [Math.max(s * (wide / 2 - 0.035), s * (wide / 2 - 0.05)), low + row * step - 0.02, Math.max(z0, z1)], { tone: 1.25 }); // prettier-ignore
          }
      if (detail < 2)
        for (const s of [-1, 1])
          for (const way of ways) {
            // its ends, closed under the crates by a leaning rail
            const z0 = way * (sides === 2 ? total : total / 2) - way * 0.02,
              z1 = sides === 2 ? 0 : rear;
            plate([s * (wide / 2 - 0.02), low - 0.03, z0], [s * (wide / 2 - 0.02), back - 0.03, z1], 0.03, 0.04, {});
          }
      for (let i = 0; i < posts; i++) {
        const x = -wide / 2 + 0.03 + (i / (posts - 1)) * (wide - 0.06),
          z = sides === 2 ? 0 : rear + 0.04;
        plate([x, 0.1, z], [x, back - 0.02, z], 0.04, 0.04);
      }
    });
    return { beds, boards, head: standAt(own, [0, back + rim, sides === 2 ? 0 : -total / 2], wide) };
  },
);

/** Broken ice heaped on a bed, a little higher at its back. It fills the joint it stands on. Joint: `top`, its face, leaning to the front. */
export const iceBed = definePart(
  'iceBed',
  {
    wide: [null, 0.1, 20, 'm'],
    deep: [null, 0.1, 3, 'm'],
    high: [0.05, 0.005, 0.6, 'm'], // at its front
    lean: [0.12, 0, 0.8, 'radians'],
    lumps: [0.014, 0, 0.1, 'm'],
    color: [0xdce8ec],
  },
  (into, own) => {
    const { fits, high, lean, lumps, color, detail, seed } = own,
      wide = (own.wide ?? fits?.wide ?? 1) - 0.01,
      deep = (own.deep ?? fits?.deep ?? 0.6) - 0.01,
      cell = detail ? 0.16 : 0.055,
      [across, down] = [Math.max(2, Math.round(wide / cell)), Math.max(2, Math.round(deep / cell))],
      chance = mulberry32(seed),
      corners = [],
      triangles = [];
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) {
        const z = deep / 2 - (j / down) * deep,
          edge = i === 0 || i === across || j === 0 || j === down,
          y = high + (deep / 2 - z) * Math.tan(lean) + (edge ? -high * 0.7 : lumps * (chance() - 0.5) * 2),
          n = [(chance() - 0.5) * 0.9, 1, Math.sin(lean) + (chance() - 0.5) * 0.9],
          long = Math.hypot(...n);
        corners.push([-wide / 2 + (i / across) * wide, y, z, n[0] / long, n[1] / long, n[2] / long, 0.84 + 0.2 * chance()]);
      }
    for (let j = 0; j < down; j++)
      for (let i = 0; i < across; i++) {
        const a = j * (across + 1) + i,
          b = a + across + 1;
        triangles.push(a, a + 1, b, a + 1, b + 1, b);
      }
    within(into, 'polished', own, builder => writeShared(builder, corners, triangles, C(color)));
    const top = new Matrix4().makeTranslation(0, high + (deep / 2) * Math.tan(lean), 0).multiply(new Matrix4().makeRotationX(lean));
    return { top: standAt({ ...own, at: own.at ? own.at.clone().multiply(top) : top }, [0, 0, 0], wide - 0.06, deep - 0.06) };
  },
);

/** A pallet of rough boards. Joints: `top`, and `sides`, the foot of each of its four sides. */
export const pallet = definePart(
  'pallet',
  { wide: [1.2, 0.3, 3, 'm'], deep: [0.8, 0.3, 3, 'm'], high: [0.144, 0.05, 0.4, 'm'], wood: [0xb08d62], wear: [0.6, 0, 1] },
  (into, own) => {
    const { wide, deep, high, wood } = own;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        plain = { step: Infinity };
      for (const z of [-1, 0, 1]) {
        const at = z * (deep / 2 - 0.05);
        board([-wide / 2, 0.011, at], [wide / 2, 0.011, at], 0.1, 0.022, { across: [0, 0, 1], ...plain });
        for (const x of [-1, 0, 1]) board([x * (wide / 2 - 0.07), 0.022, at], [x * (wide / 2 - 0.07), high - 0.044, at], 0.14, 0.1, plain);
        board([-wide / 2, high - 0.033, at], [wide / 2, high - 0.033, at], 0.1, 0.022, { across: [0, 0, 1], ...plain });
      }
      const many = Math.max(3, Math.round(wide / 0.17));
      for (let i = 0; i < many; i++) {
        const x = -wide / 2 + 0.05 + (i / (many - 1)) * (wide - 0.1);
        board([x, high - 0.011, -deep / 2], [x, high - 0.011, deep / 2], 0.1, 0.022, { across: [1, 0, 0], ...plain });
      }
    });
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      sides: [0, 1, 2, 3].map(i => {
        const turn = (i * Math.PI) / 2,
          out = i % 2 ? wide / 2 : deep / 2;
        return standAt(own, [Math.sin(turn) * out, 0, Math.cos(turn) * out], i % 2 ? deep : wide, 0.1, { turn });
      }),
    };
  },
);
