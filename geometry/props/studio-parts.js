/**
 * What a studio of drawing, painting or photography is fitted with: a table whose board tilts under a rule, an easel on a frame that rolls, a wide paper
 * that comes down a wall and runs out over the floor, lamps in soft boxes on their stands.
 *
 * ```js
 * import { backdropSweep, draftingTable, frameEasel, softLight } from 'roamwright/geometry/props/studio-parts.js';
 *
 * const { board } = draftingTable(into, { tilt: 0.35 }); // a `drawnSheet` lies on it by that joint
 * frameEasel(into, { high: 2.2 });
 * backdropSweep(into, { wide: 2.7, paper: 0xdedbd4 });
 * softLight(into, { high: 2.1, aim: -0.5, lit: true });
 * ```
 *
 * @level part
 * @need a studio: a drafting table, a painter's easel, a photographer's backdrop and lights
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { drawnSheet } from './drawn-sheet.js';
import { WOODEN } from './plank-top.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { timber } from './timber.js';

/** A table whose board tilts, a rule across it on its cords and a sheet pinned to it. One sits at +z. Joints: `board`, the board's face; `place`. */
export const draftingTable = definePart(
  'draftingTable',
  {
    wide: [1.2, 0.4, 4, 'm'],
    deep: [0.8, 0.3, 2, 'm'],
    high: [0.86, 0.3, 1.4, 'm'], // of the board's middle
    tilt: [0.28, 0, 1.4, 'radians'],
    rule: [true],
    shows: [['plan']], // what is drawn on its sheet, as `drawnSheet` takes it; null for none
    paper: [0xf4f2ea],
    of: ['iron'], // its frame's stuff; 'wood', trestles of the same shape
    metal: [0x3a3f43],
    ...WOODEN,
    wood: [0xd8c7a4],
  },
  (into, own) => {
    const { wide, deep, high, tilt, rule, shows, paper, of, metal, wood, detail } = own,
      face = standAt(own, [0, high, 0]).at.multiply(new Matrix4().makeRotationX(tilt)),
      on = { ...own, at: face };
    within(into, 'wood', on, builder => {
      const { board } = joinersBench(builder, own, wood);
      board([-wide / 2, -0.0125, 0], [wide / 2, -0.0125, 0], deep, 0.025);
      board([-wide / 2, 0.006, deep / 2 - 0.012], [wide / 2, 0.006, deep / 2 - 0.012], 0.022, 0.014); // the ledge that keeps a pencil
    });
    within(into, of, own, builder => {
      const { plate } = metalBench(builder, own, metal),
        x = wide * 0.4,
        under = high - 0.04;
      for (const side of [-1, 1]) {
        plate([side * x, 0.02, -deep * 0.42], [side * x, 0.02, deep * 0.42], 0.05, 0.04);
        plate([side * x, 0.03, 0], [side * x, under, 0], 0.05, 0.07);
        plate(
          [side * x, under + Math.sin(tilt) * deep * 0.3 - 0.01, -Math.cos(tilt) * deep * 0.3],
          [side * x, under - Math.sin(tilt) * deep * 0.3 - 0.01, Math.cos(tilt) * deep * 0.3],
          0.04,
          0.03,
        );
      }
      plate([-x, high * 0.32, 0], [x, high * 0.32, 0], 0.05, 0.03);
    });
    const sheet = { wide: Math.min(wide * 0.7, 0.9), high: Math.min(deep * 0.78, 0.62) };
    if (shows)
      drawnSheet(into, {
        ...sheet,
        // it lies on the board: its foot towards whoever draws
        at: face.clone().multiply(new Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0.001, sheet.high / 2 - 0.02)),
        bone: own.bone,
        shows,
        paper,
        curls: 0,
        seed: own.seed,
        detail,
      });
    if (rule)
      within(into, 'polished', on, builder => {
        const { plate } = metalBench(builder, own, STEEL);
        plate([-wide / 2 + 0.03, 0.006, deep * 0.16], [wide / 2 - 0.03, 0.006, deep * 0.16], 0.06, 0.006);
      });
    return {
      board: { at: face, wide, deep, bone: own.bone },
      // level, where the hands of one who sits at it are
      top: standAt(own, [0, high - Math.sin(tilt) * deep * 0.22, deep * 0.22], wide, deep * 0.55),
      place: standAt(own, [0, 0, deep / 2 + 0.3], undefined, undefined, { turn: Math.PI }),
      // the far corner of its board, upright: where a lamp is clamped
      corner: standAt(own, [-wide * 0.44, high + Math.sin(tilt) * deep * 0.47, -Math.cos(tilt) * deep * 0.47]),
    };
  },
);

/** A painter's easel for a studio: a square frame on a foot that rolls, a mast in its middle, a ledge that slides and a clamp above. Joint: `ledge`. */
export const frameEasel = definePart(
  'frameEasel',
  {
    wide: [0.58, 0.2, 3, 'm'],
    high: [2, 0.6, 6, 'm'],
    deep: [0.6, 0.2, 3, 'm'],
    up: [0.62, 0.1, 4, 'm'], // of the ledge
    holds: [0.9, 0.1, 5, 'm'], // the height between the ledge and the clamp
    lean: [0.12, 0, 0.6, 'radians'],
    ...WOODEN,
    wood: [0xb08a58],
  },
  (into, own) => {
    const { wide, high, deep, up, holds, lean, wood } = own,
      // the frame leans back about its foot
      on = (x, y, off) => [x, 0.06 + y * Math.cos(lean) + off * Math.sin(lean), deep * 0.12 - y * Math.sin(lean) + off * Math.cos(lean)];
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        across = { across: [0, Math.sin(lean), Math.cos(lean)] };
      for (const side of [-1, 1]) {
        const x = side * (wide / 2 - 0.02);
        board([x, 0.035, -deep / 2], [x, 0.035, deep / 2], 0.045, 0.06);
        board(on(x, 0, 0), on(x, high * 0.62, 0), 0.03, 0.055);
        board([x, 0.06, -deep * 0.44], on(x, high * 0.5, -0.02), 0.025, 0.035);
      }
      for (const y of [0.1, high * 0.6]) board(on(-wide / 2, y, 0), on(wide / 2, y, 0), 0.05, 0.05, across);
      board(on(0, 0.08, 0.035), on(0, high - 0.06, 0.035), 0.055, 0.03);
      board(on(-wide * 0.62, up - 0.06, 0.09), on(wide * 0.62, up - 0.06, 0.09), 0.09, 0.025, across);
      board(on(-0.06, up + holds - 0.05, 0.08), on(0.06, up + holds - 0.05, 0.08), 0.08, 0.03, across);
    });
    const [, y, z] = on(0, up - 0.045, 0.085);
    return {
      station: standAt(own, [0.05, 0, deep / 2 + 0.42], undefined, undefined, { turn: Math.PI }), // of one who paints
      ledge: { ...standAt(own, [0, y, z], wide * 1.2, 0.08), at: standAt(own, [0, y, z]).at.multiply(new Matrix4().makeRotationX(-lean)) },
    };
  },
);

/** A wide paper or cloth hung from a roll, down a wall and in one sweep out over the floor, so that no corner shows. Joint: `stage`, where one stands on it. */
export const backdropSweep = definePart(
  'backdropSweep',
  {
    wide: [2.72, 0.4, 14, 'm'],
    high: [2.8, 0.4, 9, 'm'],
    out: [2.6, 0.2, 16, 'm'], // how far it runs over the floor
    round: [0.7, 0.05, 5, 'm'], // the radius of the sweep
    paper: [0xe4e1da],
    stands: [true], // on two stands; false where the ceiling holds the roll
    metal: [0x232527],
  },
  (into, own) => {
    const { wide, high, out, paper, stands, metal, detail } = own,
      round = Math.min(own.round, high * 0.8, out * 0.8),
      steps = detail ? 4 : 10,
      off = 0.05,
      line = [[0, high, 0, 1]];
    for (let i = 0; i <= steps; i++) {
      const turn = (i / steps) * (Math.PI / 2);
      line.push([round - Math.cos(turn) * round, round - Math.sin(turn) * round, Math.sin(turn), Math.cos(turn)]);
    }
    line.push([out, 0, 1, 0]);
    within(into, 'cloth', own, builder => {
      for (const face of [1, -1]) {
        const corners = line.flatMap(([z, y, ny, nz]) =>
            [-1, 1].map(side => [
              (side * wide) / 2,
              y + 0.004 + face * 0.001,
              z + off + face * 0.001,
              0,
              ny * face,
              nz * face,
              face > 0 ? 1 : 0.7,
            ]),
          ),
          triangles = line.slice(1).flatMap((_, i) => {
            const a = i * 2;
            return face > 0 ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2];
          });
        writeShared(builder, corners, triangles, C(paper));
      }
      metalBench(builder, own, paper).tube(
        [
          [-wide / 2, high + 0.03, off - 0.02],
          [wide / 2, high + 0.03, off - 0.02],
        ],
        { thick: 0.09 },
      );
    });
    if (stands)
      within(into, 'iron', own, builder => {
        const { tube } = metalBench(builder, own, metal);
        tube(
          [
            [-wide / 2 - 0.12, high + 0.03, off - 0.02],
            [wide / 2 + 0.12, high + 0.03, off - 0.02],
          ],
          { thick: 0.03 },
        );
        for (const side of [-1, 1]) {
          const x = side * (wide / 2 + 0.1);
          tube(
            [
              [x, 0.25, off],
              [x, high + 0.1, off],
            ],
            { thick: 0.032 },
          );
          for (const turn of [0, 2.1, 4.2])
            tube(
              [
                [x, 0.42, off],
                [x + Math.cos(turn) * 0.42, 0.01, off + 0.02 + Math.sin(turn) * 0.42],
              ],
              { thick: 0.022 },
            );
        }
      });
    return { stage: standAt(own, [0, 0.005, off + (round + out) / 2], wide, out - round) };
  },
);

/** A lamp in a box of cloth on a stand, turned down or up as told. Joint: `light`, the middle of its face. */
export const softLight = definePart(
  'softLight',
  {
    wide: [0.8, 0.1, 4, 'm'],
    tall: [null, 0.1, 4, 'm'], // null, as it is wide
    deep: [0.36, 0.03, 2, 'm'],
    high: [2, 0.2, 8, 'm'], // of its middle
    aim: [-0.4, -1.5, 1.5, 'radians'], // under 0, down
    foot: [0.48, 0.1, 2, 'm'], // how far its legs reach
    lit: [true],
    cloth: [0x1f2022],
    light: [0xfff6e6],
    unlit: [0xe9e8e4], // its face when it is off
    metal: [0x2a2c2e],
  },
  (into, own) => {
    const { wide, deep, high, aim, foot, lit, cloth, light, unlit, metal } = own,
      tall = own.tall ?? wide,
      head = standAt(own, [0, high, 0]).at.multiply(new Matrix4().makeRotationX(-aim)),
      on = { ...own, at: head },
      ring = (share, z) =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) => [(a * wide * share) / 2, (b * tall * share) / 2, z]);
    within(into, 'cloth', on, builder => {
      const [back, front] = [ring(0.22, 0.02), ring(1, deep)],
        corners = [],
        triangles = [],
        color = C(cloth);
      for (let i = 0; i < 4; i++) {
        const next = (i + 1) % 4,
          [nx, ny] = [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ][i];
        for (const inner of [false, true]) {
          const at = corners.length,
            sign = inner ? -1 : 1;
          for (const [x, y, z] of [back[i], back[next], front[next], front[i]])
            corners.push([x, y, z, nx * sign, ny * sign, 0, inner ? 0.6 : 1]);
          triangles.push(...(inner ? [at, at + 1, at + 2, at, at + 2, at + 3] : [at, at + 2, at + 1, at, at + 3, at + 2]));
        }
      }
      writeShared(builder, corners, triangles, color);
      for (let i = 0; i < 4; i++)
        timber(
          builder,
          front[i],
          front[(i + 1) % 4],
          { wide: 0.03, thick: 0.03, ease: 0, step: Infinity, end: 1, across: [0, 0, 1] },
          color,
        );
    });
    within(into, lit ? 'glow' : 'cloth', on, builder =>
      builder.box(0, -tall / 2 + 0.01, deep - 0.012, wide - 0.02, tall - 0.02, 0.004, C(lit ? light : unlit)),
    );
    within(into, 'iron', on, builder =>
      metalBench(builder, own, metal).tube(
        [
          [0, 0, -0.22],
          [0, 0, 0.03],
        ],
        { thick: 0.13 },
      ),
    );
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, metal),
        hub = Math.min(0.75, high * 0.36);
      tube(
        [
          [0, 0.12, -0.06],
          [0, high - 0.05, -0.06],
        ],
        { thick: 0.026 },
      );
      for (const turn of [0.3, 0.3 + (Math.PI * 2) / 3, 0.3 + (Math.PI * 4) / 3])
        tube(
          [
            [0, hub, -0.06],
            [Math.cos(turn) * foot, 0.012, -0.06 + Math.sin(turn) * foot],
          ],
          { thick: 0.02 },
        );
    });
    return { light: { ...standAt(own, [0, high, 0], wide), at: head.clone().multiply(new Matrix4().makeTranslation(0, 0, deep)) } };
  },
);
