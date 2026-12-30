/**
 * What a workshop of today is fitted with: a heavy bench with a vice, a board that keeps every tool in its place, a drill on its column, a band saw, a
 * kiln, a potter's wheel driven by a motor. For a school of art or of building, a garage, a restorer's.
 *
 * ```js
 * import { bandSaw, benchVice, columnDrill, kiln, throwingWheel, workBench } from 'roamwright/geometry/props/workshop-parts.js';
 *
 * const { edge } = workBench(into, { wide: 2, drawers: 2 });
 * benchVice(into, { at: edge.at });
 * columnDrill(into, { stands: 'floor' }); // or on a bench, by that bench's joint `top`
 * kiln(into, { round: true, high: 0.95 }); // one that opens upwards
 * ```
 *
 * @level part
 * @need a workshop's machines and its bench: a vice, a drill, a band saw, a kiln, a potter's wheel
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

/** A bench to work at: a thick top on stout legs, a shelf beneath, drawers under one end. Joints: `top`, `edge` (its front corner, for a vice), `shelf`. */
export const workBench = definePart(
  'workBench',
  {
    wide: [1.8, 0.4, 12, 'm'],
    deep: [0.75, 0.3, 4, 'm'],
    high: [0.88, 0.3, 1.4, 'm'],
    thick: [0.07, 0.02, 0.3, 'm'],
    leg: [0.09, 0.02, 0.4, 'm'],
    of: ['wood'], // its legs' stuff; 'iron', square steel
    frame: [null], // the color of the legs; null, as the top
    shelf: [0.2, 0, 1, 'm'], // how high that lies; 0 for none
    drawers: [0, 0, 8],
    pull: [0x2b2c2d],
    ...WOODEN,
    wood: [0xa98254],
    wear: [0.6, 0, 1],
  },
  (into, own) => {
    const { wide, deep, high, thick, leg, of, frame, shelf, drawers, pull, wood, wear, detail } = own,
      under = high - thick,
      [x, z] = [wide / 2 - leg, deep / 2 - leg],
      bank = drawers ? Math.min(0.5, wide * 0.4) : 0;
    within(into, 'wood', own, builder => {
      const { board, chance } = joinersBench(builder, own, wood),
        planks = detail ? 1 : Math.max(2, Math.round(deep / 0.16));
      for (let i = 0; i < planks; i++) {
        const at = -deep / 2 + ((i + 0.5) * deep) / planks;
        board([-wide / 2, high - thick / 2, at], [wide / 2, high - thick / 2, at], deep / planks - (detail ? 0 : 0.002), thick, {
          worn: detail ? [] : [[0.2 + chance() * 0.6, 1, 1 - 0.22 * wear * chance()]],
        });
      }
      if (shelf) board([-x, shelf, 0], [x, shelf, 0], deep - leg * 2, 0.025, { tone: 0.85 });
      for (let i = 0; i < drawers; i++) {
        const tall = Math.min(0.17, (under - shelf - 0.05) / drawers),
          y = under - (i + 1) * tall;
        board(
          [x - leg / 2 - bank / 2, y + 0.004, z + leg * 0.3],
          [x - leg / 2 - bank / 2, y + tall - 0.004, z + leg * 0.3],
          bank - 0.01,
          0.025,
          { tone: 1.06 },
        );
      }
      if (drawers) {
        const tall = Math.min(0.17, (under - shelf - 0.05) / drawers) * drawers;
        board([x - leg / 2 - bank / 2, under - tall, 0], [x - leg / 2 - bank / 2, under, 0], bank, (z + leg * 0.1) * 2, { tone: 0.8 });
      }
    });
    within(into, of, own, builder => {
      const { plate } = metalBench(builder, own, frame ?? wood);
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) plate([a * x, 0, b * z], [a * x, under, b * z], leg, leg, { tones: [0.8, 1] });
        plate([a * x, under - leg / 2, -z], [a * x, under - leg / 2, z], leg * 0.6, leg, {});
      }
      for (const b of [-1, 1]) plate([-x, under - leg / 2, b * z], [x, under - leg / 2, b * z], leg * 0.6, leg);
    });
    if (drawers)
      within(into, 'iron', own, builder => {
        const { plate } = metalBench(builder, own, pull),
          tall = Math.min(0.17, (under - shelf - 0.05) / drawers);
        for (let i = 0; i < drawers; i++) {
          const [at, y] = [x - leg / 2 - bank / 2, under - (i + 0.45) * tall];
          plate([at - 0.06, y, z + leg * 0.3 + 0.025], [at + 0.06, y, z + leg * 0.3 + 0.025], 0.02, 0.014);
        }
      });
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      station: standAt(own, [wide * 0.12, 0, deep / 2 + 0.24], undefined, undefined, { turn: Math.PI }),
      edge: standAt(own, [-wide / 2 + 0.3, high, deep / 2 - 0.1]),
      ...(shelf ? { shelf: standAt(own, [0, shelf + 0.0125, 0], wide - leg * 3, deep - leg * 3, { high: under - shelf }) } : {}),
    };
  },
);

/** A vice bolted to a bench near its front edge, its jaws to +z. Joint: `jaws`, between them. */
export const benchVice = definePart(
  'benchVice',
  {
    wide: [0.13, 0.03, 0.6, 'm'], // its jaws
    open: [0.05, 0, 0.5, 'm'],
    metal: [0x2f5573],
    bright: [STEEL],
  },
  (into, own) => {
    const { wide, open, metal, bright } = own,
      y = wide * 1.05;
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, metal),
        steel = metalBench(builder, own, bright),
        jaw = wide * 0.28,
        ease = { ease: 0.004 };
      tube(
        [
          [0, 0, 0],
          [0, wide * 0.18, 0],
        ],
        { thick: wide * 1.25 },
      );
      casing([-wide * 0.32, wide * 0.15, -wide * 0.55], [wide * 0.32, wide * 0.6, wide * 0.45], ease);
      for (const from of [-jaw, open]) {
        casing([-wide / 2, wide * 0.5, from], [wide / 2, y, from + jaw], ease);
        steel.casing(
          [-wide * 0.48, y - wide * 0.2, from ? from - 0.004 : 0],
          [wide * 0.48, y + 0.004, from === -jaw ? 0.004 : from + 0.004],
        );
      }
      casing([-wide * 0.22, wide * 0.28, 0], [wide * 0.22, wide * 0.55, open + jaw], ease);
      const [front, low] = [open + jaw, wide * 0.42];
      steel.tube(
        [
          [0, low, front],
          [0, low, front + wide * 0.45],
        ],
        { thick: wide * 0.18 },
      );
      steel.tube(
        [
          [-wide * 0.55, low - wide * 0.3, front + wide * 0.36],
          [wide * 0.55, low + wide * 0.3, front + wide * 0.36],
        ],
        { thick: wide * 0.08 },
      );
    });
    return { jaws: standAt(own, [0, y, open / 2], wide, open) };
  },
);

/** A drill on a column over a table that slides up it. Joints: `table`, `bit`. */
export const columnDrill = definePart(
  'columnDrill',
  {
    stands: ['bench'], // or 'floor'
    high: [null, 0.3, 4, 'm'], // null, by what it stands on
    table: [0.55, 0.1, 0.8], // how high its table is, as a share of the way to the bit
    metal: [0x3f6f5a],
    bright: [STEEL],
    dark: [0x232527],
  },
  (into, own) => {
    const { stands, table, metal, bright, dark, detail } = own,
      high = own.high ?? (stands === 'floor' ? 1.7 : 0.95),
      size = 0.85 + high * 0.1,
      head = high - 0.34 * size,
      bit = head - 0.16 * size,
      top = 0.06 + (bit - 0.06) * (stands === 'floor' ? Math.max(table, 0.6) : table * 0.5),
      z = 0.2 * size,
      ease = { ease: detail ? 0 : 0.012 };
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, metal),
        steel = metalBench(builder, own, bright),
        black = metalBench(builder, own, dark);
      casing([-0.17 * size, 0, -0.14 * size], [0.17 * size, 0.055, 0.36 * size], ease);
      steel.tube(
        [
          [0, 0.05, -0.05],
          [0, high - 0.12, -0.05],
        ],
        { thick: 0.075 * size, sunk: true },
      );
      casing([-0.12 * size, head, -0.16 * size], [0.12 * size, high - 0.1 * size, z + 0.09 * size], ease);
      casing([-0.11 * size, high - 0.1 * size, -0.24 * size], [0.11 * size, high, z + 0.08 * size], { ease: ease.ease * 1.8, tone: 0.9 }); // over its belt
      black.tube(
        [
          [0, head - 0.02, -0.21 * size],
          [0, high - 0.09 * size, -0.21 * size],
        ],
        { thick: 0.15 * size },
      );
      casing([-0.06 * size, top - 0.07, -0.1], [0.06 * size, top - 0.02, z], ease);
      steel.casing([-0.15 * size, top - 0.025, z - 0.15 * size], [0.15 * size, top, z + 0.15 * size], { ease: 0.004 });
      steel.tube(
        [
          [0, head + 0.02, z],
          [0, bit + 0.05, z],
        ],
        { thick: 0.05 * size },
      );
      black.tube(
        [
          [0, bit + 0.05, z],
          [0, bit, z],
        ],
        { thick: 0.038 * size },
      );
      steel.tube(
        [
          [0, bit, z],
          [0, bit - 0.09 * size, z],
        ],
        { thick: 0.009 },
      );
      // the wheel of three arms that brings it down
      const hub = [0.12 * size, head + 0.07, z];
      steel.tube([hub, [hub[0] + 0.05, hub[1], z]], { thick: 0.035 });
      for (const turn of [0.5, 0.5 + (Math.PI * 2) / 3, 0.5 + (Math.PI * 4) / 3]) {
        const reach = [hub[0] + 0.06, hub[1] + Math.cos(turn) * 0.17, z + Math.sin(turn) * 0.17];
        steel.tube([[hub[0] + 0.04, hub[1], z], reach], { thick: 0.01, sunk: true });
        black.tube([[hub[0] + 0.057, hub[1] + Math.cos(turn) * 0.15, z + Math.sin(turn) * 0.15], reach], { thick: 0.03 });
      }
    });
    return { table: standAt(own, [0, top, z], 0.3 * size, 0.3 * size), bit: standAt(own, [0, bit - 0.09 * size, z]) };
  },
);

/** A band saw on its foot: two wheels in their cases, the blade between them over a level table. Joint: `table`. */
export const bandSaw = definePart(
  'bandSaw',
  {
    high: [1.75, 0.5, 4, 'm'],
    table: [0.95, 0.2, 1.4, 'm'],
    throat: [0.42, 0.1, 1.5, 'm'], // from the blade to its column
    metal: [0x5d6b72],
    door: [0xc9ccc8], // the cases' fronts
    bright: [STEEL],
  },
  (into, own) => {
    const { high, table, throat, metal, door, bright, detail } = own,
      across = throat + 0.16,
      deep = 0.24,
      [blade, back] = [across / 2 - 0.08, -across / 2 + 0.02],
      shell = across * 0.82,
      ease = { ease: detail ? 0 : 0.03 };
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, metal),
        front = metalBench(builder, own, door),
        steel = metalBench(builder, own, bright);
      casing([-across / 2 - 0.02, 0, -deep], [across / 2 + 0.02, table - shell - 0.09 > 0.06 ? table - shell - 0.09 : 0.06, deep], ease);
      for (const low of [table - shell - 0.1, high - shell]) {
        casing([-across / 2 - 0.04, low, -deep / 2], [across / 2 + 0.04, low + shell, deep / 2 - 0.02], ease);
        front.casing([-across / 2 - 0.02, low + 0.02, deep / 2 - 0.03], [across / 2 + 0.02, low + shell - 0.02, deep / 2], ease);
      }
      casing([back - 0.07, table - 0.2, -deep / 2], [back + 0.07, high - shell / 2, deep / 2 - 0.03], { ease: ease.ease / 2 });
      casing([-0.06, table - 0.12, -0.08], [blade + 0.1, table - 0.03, 0.08]);
      steel.casing([blade - 0.24, table - 0.035, -0.25], [blade + 0.26, table, 0.25], { ease: 0.004 });
      steel.plate([blade, table, 0], [blade, high - shell, 0], 0.0015, 0.016);
      casing([blade - 0.03, table + 0.16, -0.05], [blade + 0.03, high - shell + 0.02, -0.012]);
      steel.casing([blade - 0.034, table + 0.13, -0.045], [blade + 0.034, table + 0.18, 0.02]);
    });
    return { table: standAt(own, [blade, table, 0], 0.5, 0.5) };
  },
);

/** A kiln: a case of steel round firebrick, its door at the front and ajar as told, or round and opening upwards. Joints: `inside`, `top`. */
export const kiln = definePart(
  'kiln',
  {
    wide: [0.95, 0.3, 6, 'm'],
    deep: [0.95, 0.3, 6, 'm'],
    high: [1.7, 0.3, 5, 'm'],
    foot: [0.35, 0, 1, 'm'], // the frame it stands on
    round: [false],
    open: [0, 0, 2.4, 'radians'], // its door or its lid
    glow: [null], // the color of the heat within, where one sees in; null for a cold one
    metal: [STEEL],
    frame: [0x3a3d40],
    brick: [0xd9c7a4],
  },
  (into, own) => {
    const { wide, deep, high, foot, round, open, glow, metal, frame, brick, detail } = own,
      wall = Math.min(wide, deep) * 0.14,
      radius = wide / 2;
    within(into, 'iron', own, builder => {
      const { casing, plate } = metalBench(builder, own, metal),
        dark = metalBench(builder, own, frame);
      if (round) {
        const top = high - wall * 0.7;
        turned(
          builder,
          [
            [radius, foot, 0.9],
            [radius, top, 1],
          ],
          { sides: sidesFor(radius, detail) },
          C(metal),
        );
        for (const y of [foot + 0.03, (foot + top) / 2, top - 0.03])
          turned(
            builder,
            [
              [radius, y - 0.012],
              [radius + 0.006, y - 0.012],
              [radius + 0.006, y + 0.012],
              [radius, y + 0.012],
            ],
            { sides: sidesFor(radius, detail) },
            C(frame),
          );
        dark.casing([radius - 0.02, foot + 0.05, -0.12], [radius + 0.1, foot + 0.42, 0.12]);
        for (let i = 0; i < 3; i++) {
          const turn = (i * Math.PI * 2) / 3;
          dark.plate(
            [Math.sin(turn) * radius * 0.8, 0, Math.cos(turn) * radius * 0.8],
            [Math.sin(turn) * radius * 0.8, foot, Math.cos(turn) * radius * 0.8],
            0.04,
            0.04,
          );
        }
        return;
      }
      const [x, z] = [wide / 2, deep / 2];
      for (const a of [-1, 1]) {
        casing([a > 0 ? x - wall : -x, foot, -z], [a > 0 ? x : -x + wall, high, z - 0.12]);
        for (const b of [-1, 1]) dark.plate([a * (x - 0.03), 0, b * (z - 0.05)], [a * (x - 0.03), foot, b * (z - 0.05)], 0.05, 0.05);
      }
      casing([-x + wall, foot, -z], [x - wall, foot + wall, z - 0.12]);
      casing([-x + wall, high - wall, -z], [x - wall, high, z - 0.12]);
      casing([-x + wall, foot + wall, -z], [x - wall, high - wall, -z + 0.04]);
      dark.casing([x, foot + (high - foot) * 0.45, -0.1], [x + 0.1, foot + (high - foot) * 0.8, 0.14]);
      // the door, hinged at its left
      const [cos, sin] = [Math.cos(open), Math.sin(open)],
        on = (u, y, off) => [-x + u * cos - off * sin, y, z - 0.12 + u * sin + off * cos],
        across = { across: [cos, 0, sin] };
      plate(on(wide / 2, foot, 0.095), on(wide / 2, high, 0.095), wide, 0.05, across);
      for (const y of [foot + 0.25, high - 0.25]) dark.plate(on(0, y, 0.125), on(wide, y, 0.125), 0.05, 0.014, { across: [0, 1, 0] });
      dark.tube([on(wide * 0.94, foot + (high - foot) * 0.4, 0.17), on(wide * 0.94, foot + (high - foot) * 0.62, 0.17)], { thick: 0.025 });
    });
    within(into, 'stone', own, builder => {
      const { casing, plate } = metalBench(builder, own, brick);
      if (round) {
        const top = high - wall * 0.7,
          sides = sidesFor(radius, detail);
        turned(
          builder,
          [
            [radius, top],
            [radius - wall, top, 1],
            [radius - wall, foot + wall, 0.6],
            [0, foot + wall, 0.55],
          ],
          { sides },
          C(brick),
        );
        return;
      }
      const [x, z] = [wide / 2, deep / 2];
      casing([-x + wall, foot + wall, -z + 0.04], [x - wall, high - wall, -z + 0.06], { tone: 0.55 });
      const [cos, sin] = [Math.cos(open), Math.sin(open)],
        on = (u, y, off) => [-x + u * cos - off * sin, y, z - 0.12 + u * sin + off * cos];
      plate(on(wide / 2, foot + wall, 0.035), on(wide / 2, high - wall, 0.035), wide - wall * 2, 0.07, { across: [cos, 0, sin] });
    });
    if (round) {
      // the lid, hinged at the back
      const top = high - wall * 0.7,
        lid = standAt(own, [0, top, -radius])
          .at.multiply(new Matrix4().makeRotationX(-open))
          .multiply(new Matrix4().makeTranslation(0, 0, radius)),
        sides = sidesFor(radius, detail);
      within(into, 'stone', { ...own, at: lid }, builder =>
        turned(
          builder,
          [
            [0, 0, 0.8],
            [radius - 0.012, 0, 0.9],
            [radius - 0.012, wall * 0.7],
            [0, wall * 0.7],
          ],
          { sides },
          C(brick),
        ),
      );
      within(into, 'iron', { ...own, at: lid }, builder =>
        turned(
          builder,
          [
            [radius - 0.012, 0.01],
            [radius, 0.01],
            [radius, wall * 0.7 - 0.004],
            [radius - 0.012, wall * 0.7],
          ],
          { sides },
          C(metal),
        ),
      );
    }
    if (glow !== null && open)
      within(into, 'glow', own, builder =>
        builder.box(
          0,
          foot + wall + 0.02,
          round ? 0 : -deep / 2 + 0.065,
          (wide - wall * 2) * (round ? 0.6 : 0.94),
          round ? 0.01 : high - foot - wall * 2 - 0.04,
          round ? wide * 0.4 : 0.01,
          C(glow),
        ),
      );
    return {
      inside: standAt(own, [0, foot + wall, round ? 0 : -0.04], wide - wall * 2, deep - wall * 2 - 0.1, { high: high - foot - wall * 2 }),
      top: standAt(own, [0, high, 0], wide, deep),
    };
  },
);

/** A potter's wheel with its motor under a tray, and the stool's place before it. Joints: `head`, where the clay is; `place`, where one sits. */
export const throwingWheel = definePart(
  'throwingWheel',
  {
    wide: [0.62, 0.3, 2, 'm'],
    deep: [0.72, 0.3, 2, 'm'],
    high: [0.5, 0.2, 1.2, 'm'], // of the wheel's head
    head: [0.33, 0.1, 1.2, 'm'], // its breadth
    metal: [0x566066],
    tray: [0xb9c4c6],
    bright: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, head, metal, tray, bright, detail } = own,
      ease = { ease: detail ? 0 : 0.02 },
      shelf = high - 0.09;
    within(into, 'iron', own, builder => {
      const { casing, plate } = metalBench(builder, own, metal),
        steel = metalBench(builder, own, bright);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          plate(
            [a * (wide / 2 - 0.05), 0, b * (deep / 2 - 0.05)],
            [a * (wide / 2 - 0.05), shelf - 0.01, b * (deep / 2 - 0.05)],
            0.035,
            0.035,
          );
      casing([-wide * 0.36, 0.12, -deep * 0.42], [wide * 0.36, shelf - 0.02, deep * 0.12], ease);
      steel.tube(
        [
          [0, shelf - 0.02, 0],
          [0, high - 0.02, 0],
        ],
        { thick: 0.05, sunk: true },
      );
      steel.tube(
        [
          [0, high - 0.02, 0],
          [0, high, 0],
        ],
        { thick: head },
      );
      plate([wide / 2 + 0.06, 0.03, deep * 0.2], [wide / 2 + 0.06, 0.07, deep * 0.45], 0.1, 0.03); // the pedal
    });
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, tray),
        [x, z] = [wide / 2, deep / 2];
      casing([-x, shelf - 0.02, -z], [x, shelf, z], { ease: 0 });
      casing([-x, shelf, -z], [x, shelf + 0.1, -z + 0.02]);
      for (const a of [-1, 1]) casing([a > 0 ? x - 0.02 : -x, shelf, -z + 0.02], [a > 0 ? x : -x + 0.02, shelf + 0.1, z]);
      casing([-x + 0.02, shelf, z - 0.02], [x - 0.02, shelf + 0.045, z]);
    });
    return {
      head: standAt(own, [0, high, 0], head, head),
      place: standAt(own, [0, 0, deep / 2 + 0.28], undefined, undefined, { turn: Math.PI }),
    };
  },
);
