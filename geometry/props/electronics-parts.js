/**
 * What lies and stands on a bench where circuits are made: a board with its parts, a station to solder at, a cabinet of small drawers, a lens on an arm;
 * and what comes of it, a robot on wheels and a craft that flies on four or more rotors. Each stands on its joint, its face to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { circuitBoard, multicopter, smallDrawers, solderStation, wheeledRobot } from 'roamwright/geometry/props/electronics-parts.js';
 *
 * const into = new GeometryBuilder();
 * circuitBoard(into, { wide: 0.17, deep: 0.06, color: 0xe9e6dc, wires: 9 }); // one to try circuits on
 * smallDrawers(into, { rows: 12, across: 5 });
 * multicopter(into, { rotors: 6, wide: 0.8 });
 * wheeledRobot(into, { wheels: 6, mast: 0 });
 * ```
 *
 * @level part
 * @need a circuit board, a soldering station, drawers for small parts, a lens on an arm, a small robot or a drone
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { standAt, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';

const BOARD = 0x1d5c3a,
  CHIP = 0x1a1b1d,
  TIN = 0xc4c7c6,
  WIRES = [0xc0392b, 0x22262a, 0xe0b020, 0x2d62b0, 0x2f8a4a, 0xe8e6e0],
  CELLS = [0x24446b, 0xb7722c, 0x6f7377], // of small round parts
  CASE = 0x3a4650,
  DRAWER = 0x8fa9bd,
  LABEL = 0xf0eee6,
  SPONGE = 0xc9a24a,
  LIT = 0x6fe08a;

const flat = { ease: 0 };

// The parts of a board and the wires over it, its upper face at `y`.
function layCircuit(builder, own, { x, z, y, chips, wires }) {
  const { detail } = own,
    dark = metalBench(builder, own, CHIP),
    { chance } = dark,
    tin = metalBench(builder, own, TIN),
    size = Math.min(x, z);
  for (let i = 0; i < chips; i++) {
    const [px, pz] = [(chance() * 1.5 - 0.75) * x, (chance() * 1.4 - 0.7) * z],
      [hx, hz] = [size * (0.1 + 0.16 * chance()), size * (0.08 + 0.12 * chance())];
    dark.casing([px - hx, y, pz - hz], [px + hx, y + 0.004 + 0.0007 * i, pz + hz], flat);
    if (!detail) for (const side of [-1, 1]) tin.casing([px - hx * 0.85, y, pz + side * hz - 0.0012], [px + hx * 0.85, y + 0.0015, pz + side * hz + 0.0012], flat); // prettier-ignore
  }
  if (detail) return;
  for (let i = 0; i < chips * 2; i++) {
    const [px, pz, high] = [(chance() * 1.7 - 0.85) * x, (chance() * 1.7 - 0.85) * z, 0.006 + 0.008 * chance()];
    metalBench(builder, own, CELLS[i % CELLS.length]).tube([[px, y, pz], [px, y + high, pz]], { thick: 0.006 }); // prettier-ignore
  }
  for (let i = 0; i < wires; i++) {
    const [ax, az, bx, bz] = Array.from({ length: 4 }, (_, k) => (chance() * 1.6 - 0.8) * (k % 2 ? z : x)),
      rise = 0.012 + 0.02 * chance();
    metalBench(builder, own, WIRES[i % WIRES.length]).tube(
      [
        [ax, y, az],
        [ax, y + rise, az],
        [bx, y + rise, bz],
        [bx, y, bz],
      ],
      { thick: 0.0024, bend: 0.008 },
    );
  }
}

/** A board of a circuit with its chips, small round parts and wires; pale and full of wires it is one to try things on. Joint: `top`. */
export const circuitBoard = definePart(
  'circuitBoard',
  {
    wide: [0.14, 0.02, 1.2, 'm'],
    deep: [0.1, 0.02, 1.2, 'm'],
    foot: [0.008, 0, 0.1, 'm'], // the pegs under it
    chips: [5, 0, 60],
    wires: [3, 0, 60],
    color: [BOARD],
  },
  (into, own) => {
    const { wide, deep, foot, chips, wires, color, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      y = foot + 0.0018;
    within(into, 'iron', own, builder => {
      metalBench(builder, own, color).casing([-x, foot, -z], [x, y, z], flat);
      if (detail > 1) return;
      const tin = metalBench(builder, own, TIN);
      if (foot && !detail) for (const s of [-1, 1]) for (const t of [-1, 1]) tin.tube([[s * x * 0.9, 0, t * z * 0.88], [s * x * 0.9, foot, t * z * 0.88]], { thick: 0.004 }); // prettier-ignore
      layCircuit(builder, own, { x, z, y, chips, wires });
    });
    return { top: standAt(own, [0, y, 0], wide, deep) };
  },
);

/** A place to solder at: the box that heats, the iron in its spring, a sponge under it, a reel of tin beside it. Joint: `top` of the box. */
export const solderStation = definePart(
  'solderStation',
  {
    wide: [0.34, 0.12, 0.9, 'm'], // with its stand and reel
    deep: [0.17, 0.08, 0.5, 'm'],
    high: [0.12, 0.05, 0.4, 'm'],
    reel: [true],
    color: [CASE],
  },
  (into, own) => {
    const { wide, deep, high, reel, color, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      box = -x + wide * 0.42,
      stand = box + wide * 0.2;
    within(into, 'iron', own, builder => {
      const shell = metalBench(builder, own, color),
        dark = metalBench(builder, own, RUBBER),
        steel = metalBench(builder, own, STEEL);
      shell.casing([-x, 0.006, -z], [box, high, z]);
      shell.casing([stand - wide * 0.11, 0, -z * 0.5], [stand + wide * 0.11, 0.018, z], { tone: 0.7 });
      // the iron, leaning in its spring, its lead going round to the box
      const [low, up] = [[stand, 0.045, -z * 0.3], [stand, 0.13, z * 0.75]]; // prettier-ignore
      dark.tube([low, up], { thick: 0.026, tone: 1.6 });
      dark.tube([up, [stand, 0.19, z * 1.35]], { thick: 0.02 });
      if (detail > 1) return;
      metalBench(builder, own, LIT).casing([-x * 0.9, high * 0.6, z], [-x + (box + x) * 0.6, high * 0.85, z + 0.001], flat);
      dark.tube([[box - wide * 0.08, high * 0.35, z], [box - wide * 0.08, high * 0.35, z + 0.015]], { thick: 0.028 }); // prettier-ignore
      metalBench(builder, own, SPONGE).casing([stand - wide * 0.08, 0.018, z * 0.45], [stand + wide * 0.08, 0.028, z * 0.95], flat);
      steel.tube([[stand, 0.018, -z * 0.35], [stand, 0.05, -z * 0.35]], { thick: 0.008 }); // prettier-ignore
      if (!detail) dark.tube([[stand, 0.19, z * 1.35], [stand - wide * 0.1, 0.06, z * 1.7], [box - wide * 0.2, 0.012, z * 1.5], [box - wide * 0.2, high * 0.3, z]], { thick: 0.006, bend: 0.03 }); // prettier-ignore
      if (!reel) return;
      const at = x - wide * 0.09;
      steel.tube([[at - 0.018, 0.035, 0], [at + 0.018, 0.035, 0]], { thick: 0.045, tone: 1.1 }); // prettier-ignore
      for (const side of [-1, 1]) shell.tube([[at + side * 0.018, 0.035, 0], [at + side * 0.022, 0.035, 0]], { thick: 0.07, tone: 1.4 }); // prettier-ignore
    });
    return { top: standAt(own, [(box - x) / 2, high, 0], box + x, deep) };
  },
);

/** A cabinet of small drawers for screws, resistors and whatever else is counted by the hundred, a label on each and a few not pushed home. Joint: `top`. */
export const smallDrawers = definePart(
  'smallDrawers',
  {
    wide: [0.38, 0.1, 2, 'm'],
    deep: [0.16, 0.06, 0.6, 'm'],
    high: [0.52, 0.08, 2.2, 'm'],
    rows: [10, 1, 40],
    across: [4, 1, 20],
    ajar: [0.12, 0, 1], // the share of its drawers that stand open
    color: [CASE],
    drawer: [DRAWER],
  },
  (into, own) => {
    const { wide, deep, high, rows, across, ajar, color, drawer, detail } = own,
      [x, z, edge] = [wide / 2, deep / 2, 0.008],
      [stepX, stepY] = [(wide - edge * 2) / across, (high - edge * 2) / rows];
    within(into, 'iron', own, builder => {
      const shell = metalBench(builder, own, color),
        { chance } = shell;
      shell.casing([-x, 0, -z], [x, high, z - 0.006]);
      if (detail > 1) return metalBench(builder, own, drawer).casing([-x + edge, edge, z - 0.006], [x - edge, high - edge, z], flat);
      const front = metalBench(builder, own, drawer),
        label = metalBench(builder, own, LABEL);
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < across; i++) {
          const [left, low] = [-x + edge + i * stepX, edge + row * stepY],
            out = z + (chance() < ajar ? deep * (0.12 + 0.3 * chance()) : 0),
            tone = 0.85 + 0.3 * chance();
          front.casing([left + 0.002, low + 0.002, z - 0.006], [left + stepX - 0.002, low + stepY - 0.003, out], { ...flat, tone });
          if (!detail)
            label.casing([left + stepX * 0.2, low + stepY * 0.35, out], [left + stepX * 0.8, low + stepY * 0.72, out + 0.0008], flat);
        }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A lens as broad as a hand on an arm of two joints, a ring of light round it, clamped or footed on the table. Joint: `lens`. */
export const magnifierLamp = definePart(
  'magnifierLamp',
  {
    high: [0.42, 0.12, 1.2, 'm'], // of its elbow
    reach: [0.36, 0.05, 1.2, 'm'], // of the lens before its foot
    lens: [0.15, 0.04, 0.6, 'm'],
    foot: [0.16, 0.03, 0.5, 'm'],
    color: [LABEL],
  },
  (into, own) => {
    const { high, reach, lens, foot, color, detail } = own,
      y = high * 0.62,
      radius = lens / 2;
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, color),
        dark = metalBench(builder, own, RUBBER);
      tube([[0, 0, 0], [0, 0.022, 0]], { thick: foot }); // prettier-ignore
      tube([[0, 0.022, 0], [0, high, -reach * 0.18]], { thick: 0.018 }); // prettier-ignore
      tube([[0, high, -reach * 0.18], [0, y + 0.03, reach - radius]], { thick: 0.018 }); // prettier-ignore
      const count = detail ? 8 : 16;
      const ring = Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        return [Math.sin(angle) * radius, y, reach + Math.cos(angle) * radius];
      });
      tube(ring, { thick: 0.03, closed: true });
      if (!detail) dark.tube([[-0.02, high, -reach * 0.18], [0.02, high, -reach * 0.18]], { thick: 0.034 }); // prettier-ignore
    });
    if (detail < 2)
      within(into, 'clear', own, builder => {
        metalBench(builder, own, LABEL).tube([[0, y - 0.004, reach], [0, y + 0.004, reach]], { thick: lens * 0.94 }); // prettier-ignore
      });
    return { lens: standAt(own, [0, y, reach]) };
  },
);

/** A small robot as students build them: a plate on wheels, its motors under it, its board and wires on it, two eyes before it, a mast with a camera. Joint: `deck`. */
export const wheeledRobot = definePart(
  'wheeledRobot',
  {
    wide: [0.24, 0.06, 1.6, 'm'],
    deep: [0.3, 0.06, 2.4, 'm'],
    wheel: [0.085, 0.02, 0.8, 'm'],
    wheels: [4, 2, 8], // two have a ball behind them
    mast: [0.2, 0, 2, 'm'], // 0 for none
    color: [WIRES[3]],
  },
  (into, own) => {
    const { wide, deep, wheel, wheels, mast, color, detail } = own,
      [x, z, axle] = [wide / 2, deep / 2, wheel / 2],
      pairs = Math.max(1, Math.round(wheels / 2)),
      y = wheel * 0.95,
      board = y + 0.045;
    within(into, 'iron', own, builder => {
      const plate = metalBench(builder, own, color),
        dark = metalBench(builder, own, RUBBER),
        steel = metalBench(builder, own, STEEL);
      plate.casing([-x * 0.72, y, -z], [x * 0.72, y + 0.006, z], { ease: detail ? 0 : 0.004 });
      for (let i = 0; i < pairs; i++) {
        const pz = pairs > 1 ? (i / (pairs - 1) - 0.5) * (deep - wheel) : z - axle * 1.2;
        for (const side of [-1, 1]) {
          dark.tube([[side * x * 0.78, axle, pz], [side * x, axle, pz]], { thick: wheel, tone: 1.3 }); // prettier-ignore
          if (detail < 2) steel.tube([[side * x * 0.4, axle, pz], [side * (x + 0.002), axle, pz]], { thick: wheel * 0.42 }); // prettier-ignore
        }
      }
      if (pairs === 1) steel.tube([[0, 0, -z * 0.7], [0, y, -z * 0.7]], { thick: 0.022 }); // prettier-ignore
      if (mast) {
        steel.tube([[0, y, -z * 0.55], [0, y + mast, -z * 0.55]], { thick: 0.012 }); // prettier-ignore
        dark.casing([-0.035, y + mast, -z * 0.55 - 0.012], [0.035, y + mast + 0.04, -z * 0.55 + 0.016], { tone: 1.5 });
      }
      if (detail > 1) return;
      dark.casing([-x * 0.45, y + 0.006, -z * 0.35], [x * 0.45, y + 0.032, z * 0.2], { tone: 1.8 }); // its battery
      metalBench(builder, own, BOARD).casing([-x * 0.55, board, -z * 0.45], [x * 0.55, board + 0.002, z * 0.5], flat);
      for (const side of [-1, 1]) steel.tube([[side * x * 0.24, y + 0.04, z * 0.93], [side * x * 0.24, y + 0.04, z * 0.93 + 0.016]], { thick: 0.024, tone: 1.2 }); // prettier-ignore
      steel.casing([-x * 0.45, y + 0.006, z * 0.9], [x * 0.45, y + 0.055, z * 0.93], { ...flat, tone: 0.6 });
      layCircuit(builder, own, { x: x * 0.5, z: z * 0.42, y: board + 0.002, chips: 3, wires: 5 });
    });
    return { deck: standAt(own, [0, board, 0], wide * 0.6, deep * 0.6) };
  },
);

/** A craft that flies on rotors, on its two skids: an arm for each rotor, its body and battery between them, a camera under it. Joint: `middle`. */
export const multicopter = definePart(
  'multicopter',
  {
    wide: [0.46, 0.08, 3, 'm'], // from motor to motor
    rotors: [4, 3, 8],
    blade: [0.24, 0.02, 1.5, 'm'], // across a whole propeller
    high: [0.14, 0.03, 0.8, 'm'], // of its arms
    color: [CHIP],
    blades: [WIRES[2]],
  },
  (into, own) => {
    const { wide, rotors, blade, high, color, blades, detail } = own,
      out = wide / 2,
      body = Math.min(0.09, wide * 0.18);
    within(into, 'iron', own, builder => {
      const frame = metalBench(builder, own, color),
        steel = metalBench(builder, own, STEEL),
        prop = metalBench(builder, own, blades),
        { chance } = frame;
      frame.casing([-body * 0.8, high - 0.012, -body * 1.2], [body * 0.8, high + 0.035, body * 1.2], { tone: 1.7 });
      frame.casing([-body * 0.45, high + 0.035, -body], [body * 0.45, high + 0.06, body], { tone: 2.6 });
      for (let i = 0; i < rotors; i++) {
        const angle = ((i + 0.5) / rotors) * Math.PI * 2,
          [px, pz] = [Math.sin(angle) * out, Math.cos(angle) * out],
          turn = chance() * Math.PI,
          [bx, bz] = [(Math.sin(turn) * blade) / 2, (Math.cos(turn) * blade) / 2],
          top = high + 0.04;
        frame.tube([[0, high, 0], [px, high, pz]], { thick: 0.016, tone: 1.4 }); // prettier-ignore
        steel.tube([[px, high - 0.01, pz], [px, top, pz]], { thick: 0.03, tone: 0.8 }); // prettier-ignore
        prop.plate([px - bx, top, pz - bz], [px + bx, top, pz + bz], blade * 0.1, 0.0025, flat);
      }
      for (const side of [-1, 1]) {
        const skid = side * body * 1.7;
        frame.tube([[skid, 0.006, -body * 1.7], [skid, 0.006, body * 1.7]], { thick: 0.012 }); // prettier-ignore
        for (const t of detail ? [0] : [-1, 1]) frame.tube([[side * body * 0.6, high, t * body * 0.7], [skid, 0.006, t * body * 0.9]], { thick: 0.009 }); // prettier-ignore
      }
      if (!detail) steel.casing([-0.022, high - 0.055, body * 0.5], [0.022, high - 0.014, body * 0.5 + 0.04], { tone: 0.5 });
    });
    return { middle: standAt(own, [0, high + 0.06, 0], body, body * 2) };
  },
);
