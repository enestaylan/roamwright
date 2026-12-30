/**
 * What lies and hangs by a door and along a corridor of today: a mat, the box of an air conditioner on an outside wall with its pipe, a fire extinguisher
 * under its sign, a bank's machine let into a wall and the soft post that keeps cars off the kerb before it.
 *
 * ```js
 * import { bendingPost, cashMachine, coolingBox, doormat, extinguisher } from 'roamwright/geometry/props/doorside-parts.js';
 *
 * doormat(into, { wide: 1.8, deep: 0.9 });
 * coolingBox(into, { pipe: 3 }); // on a wall, its joint under the box
 * extinguisher(into, {}); // on a wall, its joint on the floor
 * cashMachine(into, { sign: 'BANK', band: 0x0a4f9e }); // in a wall, its joint on the ground before it
 * extinguisher(into, { cabinet: true }); // behind glass in a passage
 * extinguisher(into, { cabinet: true, enamel: 0xe5e2dc, high: 0.32, thick: 0.1, sign: 0 }); // in a small boat
 * bendingPost(into, {}); // on a road
 * ```
 *
 * @level part
 * @need a door mat, an air conditioner's box on a wall, a fire extinguisher with its sign, a cash machine in a wall, a post that bends when a car touches it
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, standAt, within } from './craft.js';
import { wallCase } from './wall-fittings.js';
import { arcOf, paintedLine } from './painted-line.js';
import { RUBBER, metalBench } from './sheet-metal.js';
import { letterRow } from './stroke-letters.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned, turnedAt } from './turned.js';

/** A mat before a door, ribbed, in a border of rubber. Joint: `top`. */
export const doormat = definePart(
  'doormat',
  {
    wide: [1.2, 0.2, 12, 'm'],
    deep: [0.75, 0.15, 8, 'm'],
    thick: [0.014, 0.002, 0.08, 'm'],
    border: [0.04, 0, 0.4, 'm'],
    ribs: [0.045, 0, 0.5, 'm'], // from one to the next; 0 for a smooth one
    cloth: [0x3a3633],
    rib: [0x55504a],
    edge: [RUBBER],
  },
  (into, own) => {
    const { wide, deep, thick, border, ribs, cloth, rib, edge, detail } = own;
    within(into, 'cloth', own, builder => {
      builder.box(0, 0, 0, wide, thick * 0.7, deep, C(edge));
      const [across, along] = [wide - border * 2, deep - border * 2];
      builder.box(0, 0, 0, across, thick * 0.9, along, C(cloth));
      if (!ribs || detail > 1) return;
      const each = ribs * (detail ? 2 : 1),
        count = Math.floor(along / each);
      for (let i = 0; i < count; i++) {
        const z = (i - (count - 1) / 2) * each;
        paintedLine(
          builder,
          [
            [-across / 2, z],
            [across / 2, z],
          ],
          { wide: each * 0.5, lies: true, over: thick },
          C(rib),
        );
      }
    });
    return { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);

/** The outer box of an air conditioner: a fan behind its grille, brackets under it and a pipe that goes away along the wall. Joint: `top`. */
export const coolingBox = definePart(
  'coolingBox',
  {
    wide: [0.8, 0.3, 4, 'm'],
    high: [0.56, 0.2, 3, 'm'],
    deep: [0.3, 0.1, 2, 'm'],
    fans: [1, 1, 6],
    off: [0.12, 0, 1, 'm'], // from the wall; 0 for one that stands on a roof
    brackets: [true],
    pipe: [1.2, 0, 40, 'm'], // how far it goes on; 0 for none
    way: ['up'], // or 'down', 'left', 'right'
    metal: [0xdadad4],
    dark: [0x2a2c2d],
    lagging: [0xc9c7c0], // round the pipe
  },
  (into, own) => {
    const { wide, high, deep, fans, off, brackets, pipe, way, metal, dark, lagging, detail } = own,
      z = off + deep,
      room = wide * 0.76,
      sweep = Math.min(room / fans, high) * 0.42;
    within(into, 'iron', own, builder => {
      const { casing, plate } = metalBench(builder, own, metal),
        black = metalBench(builder, own, dark);
      casing([-wide / 2, 0.02, off], [wide / 2, high, z], { ease: detail ? 0 : 0.012 });
      for (let i = 0; i < fans; i++) {
        const x = -wide / 2 + 0.03 + ((i + 0.5) * room) / fans,
          y = high / 2 + 0.01;
        paintedLine(
          builder,
          arcOf(sweep / 2, { middle: [x, y], each: detail ? 0.8 : 0.35 }),
          { wide: sweep * 0.9, closed: true, over: z + 0.007 },
          C(dark),
        );
        if (detail > 1) continue;
        const pale = C(metal);
        for (const share of detail ? [0.98] : [0.3, 0.52, 0.75, 0.98])
          paintedLine(builder, arcOf(sweep * share, { middle: [x, y], each: 0.35 }), { wide: 0.007, closed: true, over: z + 0.018 }, pale);
        for (let k = 0; k < 4; k++) {
          const turn = (k * Math.PI) / 4,
            [a, b] = [Math.cos(turn) * sweep, Math.sin(turn) * sweep];
          paintedLine(
            builder,
            [
              [x - a, y - b],
              [x + a, y + b],
            ],
            { wide: 0.007, over: z + 0.017 },
            pale,
          );
        }
      }
      if (brackets && off)
        for (const side of [-1, 1]) {
          black.plate([side * wide * 0.36, 0.005, 0], [side * wide * 0.36, 0.005, z - 0.02], 0.035, 0.03);
          black.plate([side * wide * 0.36, -0.2, 0.012], [side * wide * 0.36, 0.02, 0.012], 0.035, 0.02);
          black.plate([side * wide * 0.36, -0.17, 0.02], [side * wide * 0.36, -0.01, z * 0.6], 0.02, 0.012);
        }
      else plate([0, 0, off + deep / 2], [0, 0.02, off + deep / 2], wide * 0.8, deep * 0.7, { tone: 0.5 });
    });
    if (pipe)
      within(into, 'cloth', own, builder => {
        const x = wide / 2 + 0.07,
          y = high * 0.3,
          end = { up: [x, y + pipe, 0.03], down: [x, y - pipe, 0.03], left: [x - pipe, high + 0.12, 0.03], right: [x + pipe, y, 0.03] }[
            way
          ];
        if (!end) throw new Error(`A pipe goes up, down, left or right, not "${way}".`);
        const line = way === 'left' ? [[x, high + 0.12, 0.03], end] : [end];
        metalBench(builder, own, lagging).tube([[wide / 2 - 0.02, y, off + deep * 0.4], [x, y, off + deep * 0.4], [x, y, 0.03], ...line], {
          thick: 0.045,
          bend: 0.035,
        });
      });
    return { top: standAt(own, [0, high, off + deep / 2], wide, deep) };
  },
);

// The handle projects beyond the bottle, even on a small one. Leave room for it behind the pane.
const bottleDepth = thick => Math.max(thick, thick / 2 + 0.12) + 0.03;
const boxBottom = up => Math.max(0, up - 0.07);
const bottleFoot = (up, cabinet) => (cabinet ? Math.max(0.02, up) : up);
const markHeight = (sign, top) => (sign ? Math.max(sign, top + 0.12) : 0);

/**
 * Space for a bottle, hose, sign and optional glazed case, measured from the wall.
 *
 * @param {{ high?: number, thick?: number, up?: number, sign?: number, cabinet?: boolean }} [o] As for `extinguisher`.
 * @returns {{ wide: number, deep: number, high: number, back: number }} Metres for `roomOf`.
 */
export function extinguisherRoom({ high = 0.52, thick = 0.16, up = 0.55, sign = 1.75, cabinet = false } = {}) {
  const top = bottleFoot(up, cabinet) + high + (cabinet ? 0.08 : 0);
  return {
    wide: cabinet ? thick + 0.19 : Math.max(0.2, thick + 0.06),
    deep: bottleDepth(thick) + (cabinet ? 0.07 : 0),
    high: sign ? markHeight(sign, top) + 0.1 : top,
    back: 0,
  };
}

/** A fire extinguisher on its hook, in a glazed steel case when `cabinet` is set. The wall is behind it. Joint: `sign`. */
export const extinguisher = definePart(
  'extinguisher',
  {
    high: [0.52, 0.15, 1.5, 'm'], // of the bottle with its valve
    thick: [0.16, 0.05, 0.6, 'm'],
    up: [0.55, 0, 2, 'm'], // its foot over the floor
    sign: [1.75, 0, 4, 'm'], // the middle of the sign over the floor; 0 for none
    cabinet: [false],
    enamel: [0x99352c], // the case
    metal: [0xa8241f],
    dark: [RUBBER],
    label: [0xefece4],
  },
  (into, own) => {
    const { high, thick, metal, dark, label, detail, cabinet } = own,
      up = bottleFoot(own.up, cabinet),
      top = up + high + (cabinet ? 0.08 : 0),
      sign = markHeight(own.sign, top),
      [half, z] = [thick / 2, thick / 2 + 0.03],
      neck = high * 0.82;
    if (cabinet) {
      const from = boxBottom(up);
      wallCase(into, {
        at: own.at,
        bone: own.bone,
        wide: extinguisherRoom(own).wide,
        high: top - from,
        deep: bottleDepth(thick) + 0.05,
        from,
        color: own.enamel,
        pane: 0.63,
        seed: own.seed,
        detail,
      });
    }
    within(into, 'iron', own, builder => {
      const profile = [
        [half * 0.94, 0, 0.7],
        [half, 0.02],
        [half, neck * 0.86],
        [half * 0.7, neck * 0.96],
        [half * 0.26, neck],
        [half * 0.26, high * 0.88],
        [0, high * 0.88],
      ];
      turned(builder, profile, { sides: sidesFor(half, detail), at: [0, up, z] }, C(metal));
      const { plate, tube } = metalBench(builder, own, dark);
      plate([0, up + high * 0.87, z - 0.03], [0, up + high * 0.9, z + 0.09], 0.03, 0.03);
      plate([0, up + high * 0.93, z - 0.03], [0, up + high * 0.98, z + 0.1], 0.026, 0.012);
      if (detail < 2)
        tube(
          [
            [0, up + high * 0.87, z],
            [half * 0.7, up + high * 0.87, z + 0.03],
            [half + 0.02, up + high * 0.6, z + 0.02],
            [half + 0.015, up + high * 0.2, z + 0.01],
          ],
          { thick: 0.018, bend: 0.03 },
        );
      plate([0, up + neck * 0.7, 0.004], [0, up + neck, 0.004], 0.05, 0.008);
      plate([0, up + neck * 0.93, 0], [0, up + neck * 0.93, z - half * 0.6], 0.03, 0.01);
    });
    within(into, 'cloth', own, builder => {
      // the label runs round the front of the bottle
      const paint = C(label),
        way = [-0.9, -0.45, 0, 0.45, 0.9];
      for (let i = 1; i < way.length && detail < 2; i++) {
        const [a, b] = [way[i - 1], way[i]].map(turn => [Math.sin(turn) * (half + 0.0015), z + Math.cos(turn) * (half + 0.0015)]);
        metalBench(builder, { seed: own.seed, detail: 2 }, label).plate(
          [(a[0] + b[0]) / 2, up + neck * 0.42, (a[1] + b[1]) / 2],
          [(a[0] + b[0]) / 2, up + neck * 0.72, (a[1] + b[1]) / 2],
          Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.001,
          0.002,
          {
            across: [b[0] - a[0], 0, b[1] - a[1]].map(value => value / Math.hypot(b[0] - a[0], b[1] - a[1])),
          },
        );
      }
      if (!sign) return;
      builder.box(0, sign - 0.1, 0.004, 0.2, 0.2, 0.006, C(metal));
      paintedLine(
        builder,
        [
          [0.02, sign - 0.065],
          [0.02, sign + 0.03],
        ],
        { wide: 0.045, over: 0.008 },
        paint,
      );
      paintedLine(
        builder,
        [
          [0.02, sign + 0.045],
          [-0.03, sign + 0.05],
          [-0.05, sign - 0.02],
        ],
        { wide: 0.012, over: 0.008 },
        paint,
      );
    });
    return { sign: standAt(own, [0, sign, 0.008], 0.2, undefined, { high: 0.2 }) };
  },
);

/**
 * A bank's machine let into a wall: its plate in a frame, a screen under a hood that keeps the sun off, a sloping shelf of keys, the slots for the card, the notes and
 * the slip, and the bank's sign over it. Its joint is on the ground at the wall's face; it has no other.
 */
export const cashMachine = definePart(
  'cashMachine',
  {
    wide: [0.62, 0.4, 1.4, 'm'],
    high: [1.05, 0.7, 2, 'm'], // of the plate
    up: [0.68, 0.2, 1.4, 'm'], // its foot over the ground
    out: [0.05, 0.01, 0.4, 'm'], // how far the plate stands out of the wall
    shelf: [0.2, 0.08, 0.5, 'm'], // how far the shelf of keys and the hood stand out of it
    sign: ['BANK'], // the word over it; '' for a bare band
    signHigh: [0.26, 0, 1, 'm'], // 0 for no band
    lit: [0.75, 0, 1], // how bright its screen and its sign are
    body: [0xc9ccca],
    dark: [0x24282b],
    band: [0x0a4f9e],
    letters: [0xf2f3ee],
    screen: [0x4d86b8],
    keypad: [0x9aa0a2], // metal of the keys
  },
  (into, own) => {
    const { wide, high, up, out, shelf, sign, signHigh, lit, body, dark, band, letters, screen, detail } = own,
      half = wide / 2,
      desk = up + high * 0.36, // the shelf's height
      pane = { low: up + high * 0.5, high: up + high * 0.82, half: wide * 0.3 },
      face = out + 0.001;
    within(into, 'iron', own, builder => {
      const { casing, plate } = metalBench(builder, own, body),
        black = metalBench(builder, own, dark);
      black.casing([-half - 0.035, up - 0.035, 0], [half + 0.035, up + high + 0.035, out * 0.7], { against: BEHIND });
      casing([-half, up, 0], [half, up + high, out], { against: BEHIND });
      // the hood with its two cheeks, and the shelf that slopes to the hand
      black.plate([0, up + high * 0.88, out], [0, up + high * 0.86, out + shelf], wide * 0.86, 0.018);
      for (const side of [-1, 1])
        black.plate(
          [side * wide * 0.42, up + high * 0.78, out],
          [side * wide * 0.42, up + high * 0.84, out + shelf * 0.8],
          0.014,
          high * 0.1,
        );
      plate([0, desk + 0.05, out], [0, desk, out + shelf], wide * 0.86, 0.05);
      black.casing([-wide * 0.3, desk - high * 0.17, face], [wide * 0.3, desk - high * 0.1, face + 0.025]); // the notes come here
      black.casing([wide * 0.32, pane.low + 0.02, face], [wide * 0.45, pane.low + 0.055, face + 0.02]); // the card
      black.casing([wide * 0.32, pane.high - 0.08, face], [wide * 0.45, pane.high - 0.055, face + 0.012]); // the slip
      if (detail < 2) {
        const keys = metalBench(builder, { seed: own.seed, detail: 2 }, own.keypad),
          slope = -0.05 / shelf;
        for (let row = 0; row < 4; row++)
          for (let k = 0; k < 4; k++) {
            const [x, z] = [-0.06 + k * 0.034 + (k === 3 ? 0.012 : 0), shelf * (0.24 + row * 0.17)];
            keys.plate([x - 0.012, desk + 0.081 + slope * z, out + z], [x + 0.012, desk + 0.081 + slope * z, out + z], 0.02, 0.012);
          }
      }
      if (signHigh) metalBench(builder, own, band).casing([-half - 0.035, up + high + 0.05, 0], [half + 0.035, up + high + 0.05 + signHigh, out + 0.06], { against: BEHIND }); // prettier-ignore
    });
    within(into, lit ? 'glow' : 'cloth', own, builder => {
      const middle = (pane.low + pane.high) / 2,
        tone = C(screen).map(value => value * (lit || 0.3));
      builder.box(0, middle, face, pane.half * 2, pane.high - pane.low, 0.006, tone);
    });
    if (sign && signHigh)
      letterRow(into, {
        at: standAt(own, [0, up + high + 0.05 + signHigh * 0.28, out + 0.061]).at,
        ...{ bone: own.bone, text: sign, high: signHigh * 0.44, fit: wide * 0.92, of: lit ? 'glow' : 'cloth', color: letters, detail },
      });
    return {};
  },
);

/** A post of soft plastic on a foot of rubber, that bends when a car touches it and stands up again. Joint: `top`. */
export const bendingPost = definePart(
  'bendingPost',
  {
    high: [0.75, 0.2, 2, 'm'],
    wide: [0.08, 0.02, 0.4, 'm'],
    foot: [0.2, 0.03, 0.8, 'm'], // how broad its foot is
    bands: [2, 0, 6], // that shine back at night
    color: [0xd9531e],
    band: [0xe6e4dc],
    rubber: [RUBBER],
  },
  (into, own) => {
    const { high, wide, foot, bands, color, band, rubber, detail } = own,
      half = wide / 2,
      neck = high * 0.8,
      sides = { sides: sidesFor(half, detail) };
    within(into, 'cloth', own, builder => {
      turnedAt(builder, [0, 0, 0], [[foot / 2, 0], [foot / 2, 0.018], [half * 1.3, 0.045], [half, 0.06]], sides, C(rubber)); // prettier-ignore
      turnedAt(builder, [0, 0, 0], [[half * 1.08, 0.05], [half, high * 0.2], [half * 0.92, neck], [half * 0.96, high - half * 0.5], [half * 0.6, high - 0.006], [0, high]], sides, C(color)); // prettier-ignore
      for (let i = 0; i < bands; i++) {
        const low = neck - (i + 1) * high * 0.17,
          out = half * 1.01;
        turnedAt(builder, [0, 0, 0], [[out * 0.97, low], [out, low + 0.004], [out, low + high * 0.09], [out * 0.97, low + high * 0.09 + 0.004]], sides, C(band)); // prettier-ignore
      }
    });
    return { top: standAt(own, [0, high, 0], wide, wide) };
  },
);
