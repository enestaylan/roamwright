/**
 * What a studio of drawing, painting or photography is fitted with: a table whose board tilts under a rule, an easel on a frame that rolls, a wide paper
 * that comes down a wall and runs out over the floor, cameras, lamps on stands or hung from a grid.
 *
 * ```js
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { backdropSweep, cameraBody, draftingTable, frameEasel, softLight } from 'roamwright/geometry/props/studio-parts.js';
 *
 * const { board } = draftingTable(into, { tilt: 0.35 }); // a `drawnSheet` lies on it by that joint
 * draftingTable(into, { tilt: 0, rule: false, sideSpace: 0.48 }); // a place beside the drawing for a model
 * buildThing(into, 'drawingPlace', { tilt: 0, rule: false, sideSpace: 0.52, lamp: null }); // file under the board
 * frameEasel(into, { high: 2.2 });
 * backdropSweep(into, { wide: 2.7, paper: 0xdedbd4 });
 * cameraBody(into, { bodyWidth: 0.08, length: 0.05, finder: false, grip: false }); // compact camera
 * cameraBody(into, { length: 0.46, grip: false }); // long lens by a hide
 * buildThing(into, 'studioCamera', { high: 1.45, live: true });
 * buildThing(into, 'studioCamera', { high: 0.5, wide: 0.42, bodyWidth: 0.09, grip: false }); // tabletop
 * buildThing(into, 'studioCamera', { high: 1.8, length: 0.5, finder: false }); // at a race
 * softLight(into, { hung: true, high: 0.5, aim: -0.8 });
 * softLight(into, { tube: 0.05, tall: 1.4, aim: 0, light: 0xaaddff });
 * softLight(into, { high: 2.1, aim: -0.5, lit: true });
 * ```
 *
 * @level part
 * @need a studio: a drafting table, a painter's easel, a photographer's backdrop and lights
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { drawnSheet } from './drawn-sheet.js';
import { WOODEN } from './plank-top.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { turnedAt } from './turned.js';
import { timber } from './timber.js';

/** A table whose board tilts, a rule across it on its cords and a sheet pinned to it. One sits at +z. Joints: `board`, `top`, `corner`, `place`. A level board also has `under` for drawers and `beside` for work. */
export const draftingTable = definePart(
  'draftingTable',
  {
    wide: [1.2, 0.4, 4, 'm'],
    deep: [0.8, 0.3, 2, 'm'],
    high: [0.86, 0.3, 1.4, 'm'], // of the board's middle
    tilt: [0.28, 0, 1.4, 'radians'],
    rule: [true],
    sideSpace: [0, 0, 3, 'm'], // reserve this much to the right of a drawing on a level table without a sliding rule
    inUse: [1, 0, 1], // share of boards with work beside the sheet
    artSeed: drawnSheet.takes.artSeed,
    shows: [['plan']], // what is drawn on its sheet, as `drawnSheet` takes it; false for none
    paper: [0xf4f2ea],
    of: ['iron'], // its frame's stuff; 'wood', trestles of the same shape
    metal: [0x3a3f43],
    ...WOODEN,
    wood: [0xd8c7a4],
  },
  (into, own) => {
    const { wide, deep, high, tilt, rule, shows, paper, of, metal, wood, detail } = own,
      face = standAt(own, [0, high, 0]).at.multiply(new Matrix4().makeRotationX(tilt)),
      on = { ...own, at: face },
      free = tilt || rule || mulberry32(own.seed)() >= own.inUse ? 0 : Math.min(wide / 2, own.sideSpace),
      fixed = !tilt && wide >= 0.7 && deep >= 0.55;
    within(into, 'wood', on, builder => {
      const { board } = joinersBench(builder, own, wood);
      board([-wide / 2, -0.0125, 0], [wide / 2, -0.0125, 0], deep, 0.025);
      if (tilt) board([-wide / 2, 0.006, deep / 2 - 0.012], [wide / 2, 0.006, deep / 2 - 0.012], 0.022, 0.014); // the ledge that keeps a pencil
    });
    within(into, of, own, builder => {
      const { plate } = metalBench(builder, own, metal),
        x = wide * 0.4,
        under = high - 0.04;
      if (fixed) {
        // Four corner posts leave a clear span under the board for a shallow plan file.
        for (const side of [-1, 1]) {
          const u = side * (wide / 2 - 0.046),
            v = deep / 2 - 0.046;
          for (const z of [-v, v]) plate([u, 0, z], [u, high - 0.024, z], 0.028, 0.028);
          plate([u, high * 0.19, -v], [u, high * 0.19, v], 0.022, 0.022);
        }
        return;
      }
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
    const breadth = Math.min(wide * 0.7, 0.9, (wide - free) * 0.9),
      sheet = { wide: breadth, high: Math.min(deep * 0.78, free ? breadth / Math.SQRT2 : 0.62) };
    if (shows)
      drawnSheet(into, {
        artSeed: own.artSeed,
        ...sheet,
        // it lies on the board: its foot towards whoever draws
        at: face.clone().multiply(new Matrix4().makeRotationX(-Math.PI / 2).setPosition(-free / 2, 0.001, sheet.high / 2 - 0.02)),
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
      under: fixed ? [standAt(own, [0, high - 0.025, 0], wide - 0.13, deep - 0.09)] : [],
      beside: free > 0.06 && deep >= 0.65 ? [standAt(on, [(wide - free) / 2, 0, -deep * 0.18], free - 0.04, deep * 0.55)] : [],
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

/** A soft box or luminous tube on a stand or suspended from above. Joint: `light`, the middle of its face. */
export const softLight = definePart(
  'softLight',
  {
    wide: [0.8, 0.1, 4, 'm'],
    tall: [null, 0.1, 4, 'm'], // null, as it is wide
    deep: [0.36, 0.03, 2, 'm'],
    high: [2, 0.2, 8, 'm'], // distance of its middle from the floor, or down from its support if hung
    hung: [false],
    tube: [0, 0, 0.3, 'm'], // diameter of a tube lamp in place of the cloth box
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
      y = own.hung ? -high : high,
      head = standAt(own, [0, y, 0]).at.multiply(new Matrix4().makeRotationX(-aim)),
      on = { ...own, at: head },
      ring = (share, z) =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) => [(a * wide * share) / 2, (b * tall * share) / 2, z]);
    if (own.tube) {
      const radius = own.tube / 2;
      within(into, lit ? 'glow' : 'cloth', on, builder =>
        metalBench(builder, own, lit ? light : unlit).tube(
          [
            [0, -tall / 2, deep],
            [0, tall / 2, deep],
          ],
          { thick: own.tube },
        ),
      );
      within(into, 'iron', on, builder => {
        const { tube } = metalBench(builder, own, metal);
        tube(
          [
            [0, 0, -0.02],
            [0, 0, deep],
          ],
          { thick: 0.024 },
        );
        for (const sign of [-1, 1])
          tube(
            [
              [0, (sign * tall) / 2, deep],
              [0, sign * (tall / 2 + radius), deep],
            ],
            { thick: own.tube * 1.1 },
          );
      });
    } else {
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
    }
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, metal),
        hub = Math.min(0.75, high * 0.36);
      if (own.hung) {
        tube(
          [
            [0, 0, 0],
            [0, y, 0],
          ],
          { thick: 0.029 },
        );
        return;
      }
      tube(
        [
          [0, 0.12, 0],
          [0, high, 0],
        ],
        { thick: 0.026 },
      );
      for (const turn of [0.3, 0.3 + (Math.PI * 2) / 3, 0.3 + (Math.PI * 4) / 3])
        tube(
          [
            [0, hub, 0],
            [Math.cos(turn) * foot, 0.012, Math.sin(turn) * foot],
          ],
          { thick: 0.02 },
        );
    });
    return {
      light: { ...standAt(own, [0, y, 0], own.tube || wide), at: head.clone().multiply(new Matrix4().makeTranslation(0, 0, deep)) },
    };
  },
);

/**
 * A camera facing +z, from a bare body with a short lens to a studio camera with viewfinder and pan handle.
 * Joints: `lens` on the front element and `shoe` for an accessory.
 */
export const cameraBody = definePart(
  'cameraBody',
  {
    bodyWidth: [0.16, 0.04, 0.6, 'm'], // breadth of the body
    length: [0.2, 0.02, 1.5, 'm'], // lens, ahead of the body
    grip: [true],
    finder: [true],
    live: [false],
    color: [0x222327],
    glass: [0x263642],
    tally: [0xeb4432],
  },
  (into, own) => {
    const { bodyWidth: size, length, grip, finder, live, color, glass, tally, detail } = own,
      half = size / 2,
      axis = size * 0.81,
      front = size * 0.62,
      rim = size * 0.4,
      shoe = size * (finder ? 2.18 : 1.32);
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      tube(
        [
          [0, 0, 0],
          [0, size * 0.35, 0],
        ],
        { thick: Math.max(size * 0.91, own.fits?.wide ?? 0) },
      );
      casing([-half, size * 0.32, -size], [half, size * 1.32, front]);
      const lens = new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, axis, front);
      // The focus rings stand proud of the barrel. Carry the hood beyond the front glass.
      const profile = detail
        ? [
            [0.8, 0],
            [0.8, 0.78],
          ]
        : [
            [0.8, 0],
            [0.8, 0.12],
            [0.9, 0.14],
            [0.9, 0.33],
            [0.8, 0.35],
            [0.8, 0.49],
            [0.93, 0.5],
            [0.93, 0.69],
            [0.8, 0.7],
            [0.8, 0.78],
          ];
      turnedAt(
        builder,
        lens,
        [...profile, [1, 0.84], [1, 1], [0.9, 1], [0.78, 0.88]].map(([r, z]) => [rim * r, length * z]),
        { sides: [20, 12, 8][detail] },
        C(color),
      );
      if (finder) {
        casing([-size * 0.1, size * 1.32, -size * 0.55], [size * 0.1, size * 1.54, -size * 0.35]);
        casing([-size * 0.59, size * 1.47, -size * 0.61], [size * 0.59, size * 2.18, -size * 0.31]);
      }
      if (grip) {
        tube(
          [
            [0, size * 0.2, 0],
            [size * 0.87, size * 0.2, 0],
            [size * 1.13, -size * 0.53, -size * 2.21],
          ],
          { thick: size * 0.1, bend: 0.03 },
        );
        tube(
          [
            [size * 1.13, -size * 0.53, -size * 2.21],
            [size * 1.22, -size * 0.78, -size * 2.97],
          ],
          { thick: size * 0.19 },
        );
      }
      if (!detail) {
        casing([-half * 0.86, size * 0.44, -size * 1.33], [half * 0.86, size * 1.2, -size], { tone: 0.7 });
        for (let i = 0; i < 6; i++) {
          const z = size * (0.29 - i * 0.16);
          casing([half, size * 0.56, z], [half + 0.004, size * 1.03, z + size * 0.07], { tone: 0.4 });
        }
      }
    });
    within(into, 'polished', own, builder => {
      const { tube, casing } = metalBench(builder, own, glass);
      tube(
        [
          [0, axis, front + length * 0.85],
          [0, axis, front + length * 0.885],
        ],
        { thick: rim * 1.58 },
      );
      if (finder) casing([-half, size * 1.54, -size * 0.63], [half, size * 2.11, -size * 0.61]);
    });
    if (live) within(into, 'glow', own, builder => builder.box(0, size * 1.24, front + 0.002, size * 0.24, size * 0.08, 0.004, C(tally)));
    return { lens: standAt(own, [0, axis, front + length * 0.885]), shoe: standAt(own, [0, shoe, finder ? -size * 0.45 : 0]) };
  },
);
