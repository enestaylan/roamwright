/**
 * What lies about where people draw, cut and paint: a board that keeps every tool in its outline, a chest of flat drawers for sheets, a mat with its knife and
 * rule among the scraps, pots of pencils and of brushes, tubes round a palette, a table lit from under, a lamp on two arms clamped to a table's edge.
 *
 * ```js
 * import { armLamp, cuttingSheet, lightTable, paintKit, planChest, pencilPot, toolBoard } from 'roamwright/geometry/props/atelier-parts.js';
 *
 * toolBoard(into, { wide: 1.6, high: 1 }); // on a wall, its lower edge at the joint
 * const { top } = planChest(into, { drawers: 7 });
 * planChest(into, { suspended: true, drawers: 1, foot: 0, open: 0 }); // fixed by its top
 * cuttingSheet(into, { at: top.at, seed: 3 });
 * pencilPot(into, { holds: 'brushes', count: 9 });
 * ```
 *
 * @level part
 * @need the small tools of a studio of drawing, model making or painting, on its tables and walls
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { drawnSheet } from './drawn-sheet.js';
import { joinersBench, standAt, within } from './craft.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned, turnedAt } from './turned.js';

// The colours of what is small on them and nobody tells.
const OWN = Object.freeze({
  label: 0xf0ede2,
  pencilTip: 0xc9a274,
  bristle: 0x3a2a1e,
  hogHair: 0xb98d5c,
  sable: 0x8a3b2a,
  tube: 0xc9ccd0,
  cap: 0x26272a,
  lining: 0xe9e6dc,
  bulb: 0xe8e6de,
});

const TAU = Math.PI * 2,
  // a thing that lies: its upright laid along x, turned `yaw` on the table
  lying = (x, y, z, yaw) => new Matrix4().makeRotationY(yaw).setPosition(x, y, z).multiply(new Matrix4().makeRotationZ(-Math.PI / 2)); // prettier-ignore

// Each tool of the board: how much of its width it takes, and how it is drawn, its hook at `[0, 0]`, from two benches, steel and grip.
const HUNG = [
  { wide: 0.17, long: 0.31, draw: ({ steel, grip }) => (steel.plate([-0.06, -0.02, 0], [0.06, -0.02, 0], 0.028, 0.028, { across: [0, 1, 0] }), grip.plate([0, -0.03, 0], [0, -0.3, 0], 0.028, 0.02)) }, // a hammer
  { wide: 0.2, long: 0.47, draw: ({ steel, grip }) => (steel.plate([0.02, -0.12, 0], [0.02, -0.46, 0], 0.09, 0.002), grip.plate([0.02, 0, 0], [0.02, -0.13, 0], 0.1, 0.022)) }, // a saw
  { wide: 0.1, long: 0.21, draw: ({ steel, grip }) => { for (const s of [-1, 1]) { grip.tube([[s * 0.012, -0.07, 0], [s * 0.034, -0.13, 0], [s * 0.026, -0.2, 0]], { thick: 0.013 }); steel.plate([s * 0.006, 0, 0], [s * 0.012, -0.075, 0], 0.012, 0.01); } } }, // pliers
  { wide: 0.05, long: 0.23, draw: ({ steel, grip }) => (grip.plate([0, 0, 0], [0, -0.1, 0], 0.026, 0.024, { ease: 0.008 }), steel.plate([0, -0.1, 0], [0, -0.22, 0], 0.006, 0.006)) }, // a screwdriver
  { wide: 0.05, long: 0.26, draw: ({ steel, grip }) => (grip.plate([0, 0, 0], [0, -0.12, 0], 0.03, 0.026, { ease: 0.009 }), steel.plate([0, -0.12, 0], [0, -0.25, 0], 0.018, 0.004)) }, // a chisel
  { wide: 0.26, long: 0.37, draw: ({ steel }) => (steel.plate([-0.11, 0, 0], [-0.11, -0.36, 0], 0.032, 0.002), steel.plate([-0.11, -0.345, 0], [0.11, -0.345, 0], 0.03, 0.002, { across: [0, 1, 0] })) }, // a square
  { wide: 0.16, long: 0.36, draw: ({ steel, grip }) => (steel.plate([-0.06, 0, 0], [-0.06, -0.34, 0], 0.022, 0.007), steel.plate([-0.07, -0.01, 0], [0.05, -0.01, 0], 0.02, 0.016, { across: [0, 1, 0] }), steel.plate([-0.07, -0.22, 0], [0.05, -0.22, 0], 0.02, 0.016, { across: [0, 1, 0] }), grip.plate([0.04, -0.23, 0], [0.04, -0.35, 0], 0.026, 0.026, { ease: 0.008 })) }, // a clamp
  { wide: 0.06, long: 0.43, draw: ({ steel }) => steel.plate([0, 0, 0], [0, -0.42, 0], 0.03, 0.0015) }, // a steel rule
]; // prettier-ignore

/** A board on a wall with its tools on their hooks, each in the outline painted for it; some are in use, and leave it empty. Joint: `face`. */
export const toolBoard = definePart(
  'toolBoard',
  {
    wide: [1.6, 0.3, 12, 'm'],
    high: [1, 0.5, 3, 'm'],
    surface: [0xb99a6c],
    outline: [0x7d6442],
    grips: [[0xb4432e, 0x2f5f9a, 0xd0a13a, 0x2b2b2d, 0x9b7748]],
    metal: [STEEL],
    gone: [0.12, 0, 1], // how many of them somebody has
    wear: [0.6, 0, 1],
  },
  (into, own) => {
    const { wide, high, surface, outline, grips, metal, gone, seed, detail } = own,
      random = mulberry32(seed * 57 + 3),
      hung = [];
    // in rows from its top, as many as it is high; each tool one that still has room there
    for (let y = high - 0.07, deep = 0; y > 0.2; y -= deep + 0.08) {
      deep = 0;
      for (let x = -wide / 2 + 0.05; ; x += 0.02 + 0.05 * random()) {
        const fits = HUNG.filter(({ wide: broad, long }) => x + broad < wide / 2 - 0.03 && y - long > 0.02);
        if (!fits.length) break;
        const tool = fits[Math.floor(random() * fits.length)],
          many = tool.wide < 0.11 ? 2 + Math.floor(random() * 4) : 1; // most come in a row of sizes
        deep = Math.max(deep, tool.long);
        for (let i = 0; i < many && x + tool.wide < wide / 2 - 0.03; i++) {
          hung.push({ tool, x: x + tool.wide / 2, y: y - 0.01 * random(), size: 1 - i * 0.09, isGone: random() < gone, grip: grips[Math.floor(random() * grips.length)], lean: (random() - 0.5) * 0.07 }); // prettier-ignore
          x += tool.wide * (1.12 - i * 0.05);
        }
      }
    }
    within(into, 'wood', own, builder => joinersBench(builder, own, surface).board([0, 0, 0.009], [0, high, 0.009], wide, 0.018, { step: Infinity })); // prettier-ignore
    if (detail > 1) return { face: standAt(own, [0, high / 2, 0.018], wide, 0, { high }) };
    const frameOf = ({ x, y, size, lean }, z) => {
      const frame = standAt(own, [x, y, z]).at;
      return frame.multiply(new Matrix4().makeRotationZ(lean).multiply(new Matrix4().makeScale(size, size, 1)));
    };
    for (const [i, each] of hung.entries()) {
      if (each.isGone) {
        // its painted outline is all there is of it: flat on the board
        within(into, 'cloth', { ...own, at: frameOf({ ...each, lean: 0 }, 0.0195) }, builder => {
          const flat = metalBench(builder, { seed: seed + i, detail: 1 }, outline),
            thin = { plate: (from, to, broad, _thick, { across } = {}) => flat.plate(from, to, broad, 0.001, across && { across }), tube: points => flat.plate(points[0], points.at(-1), 0.012, 0.001) }; // prettier-ignore
          each.tool.draw({ steel: thin, grip: thin });
        });
        continue;
      }
      within(into, 'iron', { ...own, at: frameOf(each, 0.036) }, builder =>
        each.tool.draw({ steel: metalBench(builder, { seed: seed + i, detail }, metal), grip: metalBench(builder, { seed: seed + i, detail }, each.grip) }),
      ); // prettier-ignore
      within(into, 'iron', { ...own, at: standAt(own, [each.x, each.y + 0.006, 0]).at }, builder =>
        builder.box(0, 0, 0.024, 0.005, 0.005, 0.04, C(metal)),
      );
    }
    return { face: standAt(own, [0, high / 2, 0.018], wide, 0, { high }) };
  },
);

/** A chest of flat drawers for sheets as large as a table, one or two not quite shut. Joint: `top`. */
export const planChest = definePart(
  'planChest',
  {
    wide: [1.35, 0.5, 4, 'm'],
    deep: [0.95, 0.4, 2, 'm'],
    suspended: [false], // hung by its top, as under a drawing table, fitted to that joint
    drawers: [8, 1, 24],
    tall: [0.085, 0.04, 0.3, 'm'], // of a drawer
    foot: [0.12, 0, 0.6, 'm'],
    metal: [0xb9bab4],
    pull: [0x2d2e30],
    open: [0.3, 0, 1], // how likely one has been left ajar
  },
  (into, own) => {
    const { drawers, tall, foot, metal, pull, open, seed, detail, suspended } = own,
      { wide = own.wide, deep = own.deep } = (suspended && own.fits) || {},
      random = mulberry32(seed * 91 + 5),
      high = foot + drawers * tall + 0.03,
      front = deep / 2,
      base = suspended ? standAt(own, [0, -high, 0]) : own;
    within(into, 'iron', base, builder => {
      const { casing } = metalBench(builder, own, metal),
        dark = metalBench(builder, own, pull);
      casing([-wide / 2, foot, -front], [wide / 2, high, front - 0.02], { ease: detail ? 0 : 0.006 });
      if (foot) dark.casing([-wide / 2 + 0.03, 0, -front + 0.03], [wide / 2 - 0.03, foot, front - 0.05]);
      for (let i = 0; i < drawers; i++) {
        const y = foot + 0.012 + i * tall,
          out = random() < open * 0.4 ? 0.03 + 0.16 * random() ** 2 : 0;
        casing([-wide / 2 + 0.02, y, front - 0.022], [wide / 2 - 0.02, y + tall - 0.008, front + out], { tone: 1.04 });
        if (detail > 1) continue;
        for (const side of [-1, 1]) {
          dark.casing(
            [side * wide * 0.27 - 0.05, y + tall * 0.34, front + out],
            [side * wide * 0.27 + 0.05, y + tall * 0.52, front + out + 0.018],
          );
        }
        builder.box(0, y + tall * 0.25, front + out + 0.001, 0.09, tall * 0.4, 0.002, C(OWN.label)); // the card that says what is in it
      }
    });
    return { top: standAt(base, [0, high, 0], wide, deep) };
  },
);

/** A mat, the soft green sheet one cuts on: a knife and a steel rule on it, strips of card cut off and left. Joint: `top`. */
export const cuttingSheet = definePart(
  'cuttingSheet',
  {
    wide: [0.6, 0.2, 2, 'm'],
    deep: [0.45, 0.15, 1.5, 'm'],
    mat: [0x2c6652],
    lines: [0xcfd8a4],
    knife: [0xe0a52c],
    card: [0xf0ece2],
    scraps: [9, 0, 60],
  },
  (into, own) => {
    const { wide, deep, mat, lines, knife, card, scraps, seed, detail } = own,
      random = mulberry32(seed * 17 + 11),
      thick = 0.003;
    within(into, 'cloth', own, builder => {
      builder.box(0, 0, 0, wide, thick, deep, C(mat));
      if (detail > 1) return;
      const each = 0.05;
      for (let x = -wide / 2 + each; x < wide / 2 - 0.01; x += each) builder.box(x, thick, 0, 0.0008, 0.0002, deep - 0.03, C(lines));
      for (let z = -deep / 2 + each; z < deep / 2 - 0.01; z += each) builder.box(0, thick, z, wide - 0.03, 0.0002, 0.0008, C(lines));
      for (let i = 0; i < scraps; i++) {
        const [u, v] = [random() - 0.5, random() - 0.5];
        builder.box(u * wide * 1.15, thick + 0.0004 * i, v * deep * 1.15, 0.02 + 0.14 * random() ** 2, 0.0018, 0.006 + 0.03 * random(), C(card), random() * 3); // prettier-ignore
      }
    });
    within(into, 'iron', own, builder => {
      const steel = metalBench(builder, own, STEEL),
        grip = metalBench(builder, own, knife),
        turn = 0.3 + random() * 0.5,
        ahead = (along, off = 0) => [
          Math.cos(turn) * along - Math.sin(turn) * off,
          thick + 0.004,
          Math.sin(turn) * along + Math.cos(turn) * off,
        ];
      steel.plate(ahead(-wide * 0.36, -0.05), ahead(wide * 0.36, -0.05), 0.03, 0.0015, { across: [-Math.sin(turn), 0, Math.cos(turn)] });
      grip.plate([0.04, thick + 0.012, 0.08], [0.17, thick + 0.012, 0.12], 0.022, 0.014, { across: [-0.3, 0, 0.95], ease: 0.005 });
      steel.plate([0.0, thick + 0.012, 0.0677], [0.04, thick + 0.012, 0.08], 0.009, 0.001, { across: [-0.3, 0, 0.95] });
    });
    return { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);

/** A pot with what one draws or paints with standing in it, each leaning its own way: `pencils`, `brushes` or `tools` for clay. Joint: `rim`. */
export const pencilPot = definePart(
  'pencilPot',
  {
    radius: [0.042, 0.015, 0.3, 'm'],
    high: [0.1, 0.03, 0.6, 'm'],
    holds: ['pencils'],
    count: [8, 0, 40],
    pot: [0xd8d3c6],
    shafts: [[0xd8a02e, 0xb03a2e, 0x2f5f9a, 0x2b2b2d, 0x3f7a52, 0xb98d5c]],
  },
  (into, own) => {
    const { radius, high, holds, count, pot, shafts, seed, detail } = own,
      random = mulberry32(seed * 41 + 1),
      sides = sidesFor(radius, detail);
    within(into, 'clay', own, builder =>
      turned(builder, [[radius * 0.86, 0, 0.8], [radius, 0.008], [radius, high], [radius * 0.92, high, 0.9], [radius * 0.86, high * 0.72, 0.4], [0, high * 0.7, 0.3]], { sides }, C(pot)),
    ); // prettier-ignore
    if (detail > 1) return { rim: standAt(own, [0, high, 0]) };
    within(into, 'wood', own, builder => {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * TAU + random(),
          lean = 0.12 + 0.2 * random(),
          long = high * (1.35 + 0.6 * random()),
          frame = new Matrix4().makeRotationY(angle).multiply(new Matrix4().makeRotationX(lean)),
          thick = holds === 'pencils' ? 0.0037 : 0.0032;
        frame.setPosition(Math.sin(angle) * radius * 0.1, 0.012, Math.cos(angle) * radius * 0.1);
        const shaft = C(shafts[Math.floor(random() * shafts.length)]);
        turnedAt(builder, frame, [[thick, 0], [thick, long]], { sides: 6 }, shaft); // prettier-ignore
        if (holds === 'pencils') turnedAt(builder, frame, [[thick, long], [0.0008, long + 0.014, 1.5]], { sides: 6 }, C(OWN.pencilTip));
        else if (holds === 'brushes') {
          turnedAt(builder, frame, [[thick * 1.3, long], [thick * 1.6, long + 0.022]], { sides: 6 }, C(STEEL)); // prettier-ignore
          turnedAt(builder, frame, [[thick * 1.6, long + 0.022], [thick * 2.3, long + 0.036], [0.0006, long + 0.062]], { sides: 6 }, C([OWN.bristle, OWN.hogHair, OWN.sable][i % 3])); // prettier-ignore
        } else turnedAt(builder, frame, [[0.001, long], [0.012, long + 0.02], [0.011, long + 0.036], [0.001, long + 0.045]], { sides: 8, flat: 0.25 }, C(STEEL)); // prettier-ignore
      }
    });
    return { rim: standAt(own, [0, high, 0]) };
  },
);

/** A palette somebody has worked on, with half-pressed tubes of paint and a stained rag beside it. Joint: `top`. */
export const paintKit = definePart(
  'paintKit',
  {
    wide: [0.4, 0.2, 1, 'm'],
    deep: [0.3, 0.15, 0.8, 'm'],
    board: [0xa9743f],
    paints: [[0xb3352a, 0x2a4f8f, 0xe0b32e, 0x3c7a4a, 0xf2efe6, 0x5a3422, 0x1f1f22, 0xd9762f]],
    tubes: [7, 0, 30],
    rag: [0xd6cfc0],
  },
  (into, own) => {
    const { wide, deep, board, paints, tubes, rag, seed, detail } = own,
      random = mulberry32(seed * 23 + 9),
      flat = deep / wide,
      radius = wide / 2,
      thick = 0.005;
    within(into, 'wood', own, builder =>
      turned(builder, [[radius, 0, 0.7], [radius, thick], [0, thick]], { sides: sidesFor(radius, detail) * 2, flat, drawn: angle => 1 - 0.22 * Math.max(0, Math.cos(angle - 0.9)) ** 14 }, C(board)),
    ); // prettier-ignore
    if (detail > 1) return { top: standAt(own, [0, thick, 0], wide, deep) };
    within(into, 'polished', own, builder => {
      const many = paints.length;
      for (let i = 0; i < many; i++) {
        const angle = 1.7 + (i / many) * 4.2,
          size = 0.012 + 0.008 * random(),
          at = [Math.sin(angle) * radius * 0.78, thick, Math.cos(angle) * radius * 0.78 * flat];
        turned(builder, [[size, 0], [size * 0.85, size * 0.35], [size * 0.3, size * 0.7], [0, size * 0.75]], { sides: 8, at, drawn: a => 1 + 0.18 * Math.sin(a * 3 + i) }, C(paints[i])); // prettier-ignore
        // and where it was drawn out and mixed
        const mixed = [(random() - 0.5) * wide * 0.5, thick, (random() - 0.5) * deep * 0.45];
        turned(builder, [[0.02 + 0.03 * random(), 0], [0, 0.0012 + 0.0004 * i]], { sides: 9, at: mixed, flat: 0.6, drawn: a => 1 + 0.3 * Math.sin(a * 2 + i * 1.7) }, C(paints[i]).map((value, k) => (value + C(paints[(i + 4) % many])[k]) / 2)); // prettier-ignore
      }
    });
    within(into, 'iron', own, builder => {
      for (let i = 0; i < tubes; i++) {
        const long = 0.07 + 0.05 * random(),
          pressed = 0.25 + 0.6 * random(),
          at = lying((random() - 0.3) * wide * 1.1, 0.006 * (0.6 + pressed), deep * 0.56 + 0.05 * random() + (i % 2) * 0.03, random() * 6),
          label = C(paints[Math.floor(random() * paints.length)]);
        turnedAt(builder, at, [[0.002, 0], [0.011, long * 0.12], [0.012, long]], { sides: 8, flat: pressed }, C(OWN.tube)); // prettier-ignore
        turnedAt(builder, at, [[0.0125, long * 0.5], [0.0128, long * 0.88]], { sides: 8, flat: pressed }, label); // prettier-ignore
        turnedAt(builder, at, [[0.006, long], [0.006, long + 0.012], [0, long + 0.012]], { sides: 8 }, C(OWN.cap)); // prettier-ignore
      }
    });
    within(into, 'cloth', own, builder =>
      turned(builder, [[0.07, 0, 0.8], [0.05, 0.012], [0.02, 0.026], [0, 0.021]], { sides: 14, at: [-wide * 0.62, 0, deep * 0.3], drawn: (a, y) => 1 + 0.3 * Math.sin(a * 5 + y * 90) + 0.14 * Math.sin(a * 9) }, C(rag)),
    ); // prettier-ignore
    return { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);

/** A table with a lit pane for its top, a drawing taped over another on it to be traced. Joints: `top`, `station`. */
export const lightTable = definePart(
  'lightTable',
  {
    wide: [1.2, 0.4, 4, 'm'],
    deep: [0.8, 0.3, 2, 'm'],
    high: [0.9, 0.4, 1.3, 'm'],
    metal: [0xd4d5d1],
    glow: [0xf4f3e8],
    sheets: [2, 0, 6],
  },
  (into, own) => {
    const { wide, deep, high, metal, glow, sheets, seed, detail } = own,
      random = mulberry32(seed * 13 + 2),
      case_ = 0.13;
    within(into, 'iron', own, builder => {
      const { casing, plate } = metalBench(builder, own, metal);
      casing([-wide / 2, high - case_, -deep / 2], [wide / 2, high - 0.004, deep / 2], { ease: detail ? 0 : 0.008 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) plate([a * (wide / 2 - 0.05), 0, b * (deep / 2 - 0.05)], [a * (wide / 2 - 0.05), high - case_, b * (deep / 2 - 0.05)], 0.04, 0.04); // prettier-ignore
      plate([-wide / 2 + 0.05, 0.2, -deep / 2 + 0.05], [wide / 2 - 0.05, 0.2, -deep / 2 + 0.05], 0.03, 0.03);
    });
    within(into, 'glow', own, builder => builder.box(0, high - 0.004, 0, wide - 0.07, 0.004, deep - 0.07, C(glow)));
    if (detail < 2)
      for (let i = 0; i < sheets; i++)
        drawnSheet(into, {
          ...{ wide: 0.42, high: 0.3, lies: true, shows: ['plan', 'sketch', 'fields'], seed: seed * 7 + i, detail, bone: own.bone },
          at: standAt(own, [(i - (sheets - 1) / 2) * 0.42 + 0.06 * random(), high + 0.001 * (i + 1), (random() - 0.5) * 0.2], 0, 0, { turn: (random() - 0.5) * 0.5 }).at,
        }); // prettier-ignore
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      station: standAt(own, [0, 0, deep / 2 + 0.24], undefined, undefined, { turn: Math.PI }),
    };
  },
);

/** A lamp on two sprung arms, fixed to a low mounting plate. Joint: `lamp`, under its shade. */
export const armLamp = definePart(
  'armLamp',
  {
    reach: [0.42, 0.1, 1.2, 'm'],
    high: [0.46, 0.15, 1.4, 'm'],
    shade: [0x2c2d30],
    metal: [0x2c2d30],
    lit: [false],
    glow: [0xfff0cf],
  },
  (into, own) => {
    const { reach, high, shade, metal, lit, glow, detail } = own,
      elbow = [-reach * 0.32, high * 0.62, 0],
      head = [reach * 0.72, high * 0.9, 0];
    within(into, 'iron', own, builder => {
      const { tube, casing } = metalBench(builder, own, metal);
      casing([-0.035, 0, -0.025], [0.035, 0.012, 0.025]);
      for (const z of [-0.012, 0.012]) {
        tube([[0, 0.01, z], [elbow[0], elbow[1], z]], { thick: 0.007 }); // prettier-ignore
        tube([[elbow[0], elbow[1], z], [head[0] - 0.02, head[1] + 0.03, z]], { thick: 0.007 }); // prettier-ignore
      }
      turned(builder, [[0.075, -0.055], [0.066, -0.03], [0.034, 0.03], [0.026, 0.06], [0, 0.064]], { sides: sidesFor(0.075, detail), at: head }, C(shade)); // prettier-ignore
      turned(builder, [[0, 0.02, 0.6], [0.032, 0.02, 0.6], [0.073, -0.054, 0.7]], { sides: sidesFor(0.075, detail), at: head }, C(OWN.lining)); // prettier-ignore
    });
    within(into, lit ? 'glow' : 'clay', own, builder => turned(builder, [[0, -0.042], [0.022, -0.026], [0.02, 0], [0, 0.02]], { sides: 10, at: head }, C(lit ? glow : OWN.bulb))); // prettier-ignore
    return { lamp: standAt(own, [head[0], head[1] - 0.055, head[2]]) };
  },
);
