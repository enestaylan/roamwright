/**
 * Instruments with a face to read and knobs to turn: a case for a bench with its lit screen, a frame full of such cases, a desk of sliders
 * and a microphone on its arm. What stands on them is worked out from a few words, so that no two in a row need be alike. Each stands
 * upright at its joint, its face to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { instrumentCase, sliderDesk, rackUnit } from 'roamwright/geometry/props/instrument-parts.js';
 *
 * const into = new GeometryBuilder();
 * instrumentCase(into, { shows: 'trace', knobs: [2, 4], sockets: 4 }); // an oscilloscope
 * rackUnit(into, { high: 0.43, units: [{ kind: 'monitor', glass: 0x303638 }] }); // tube monitor
 * rackUnit(into, { wide: 0.48, high: 0.12, units: [{ kind: 'deck', color: 0x8d8271 }] }); // tape transport
 * rackUnit(into, { units: [{ kind: 'patch', cords: [[1, 12, 0.2, 0xc7aa89]] }] }); // telephone exchange
 * sliderDesk(into, { wide: 1.4, strips: 24 });
 * ```
 *
 * @level part
 * @need an oscilloscope, a power supply, a rack of machines, a mixing desk or a microphone, for a laboratory, a studio, a bridge of a ship
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { writeShared } from './shared-corners.js';
import { OVER, standAt, UNDER, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';

const CASE = 0xc9c6b8,
  DARK = 0x101614,
  TRACE = 0x7dffb0,
  FIGURE = 0xff5a3c, // of lit figures
  LAMPS = [0x5cff7a, 0x5cff7a, 0xffc04a, 0xff4a3a, 0x6ab4ff],
  SOCKETS = [0xb3261e, 0x1b1b1b, 0x2c5aa0, 0x2f7d3a],
  // the seven strokes of a figure, `[x, y, upright]` of its half breadth and half height, and which each figure lights
  STROKES = [[0, 1, 0], [-1, 0.5, 1], [1, 0.5, 1], [0, 0, 0], [-1, -0.5, 1], [1, -0.5, 1], [0, -1, 0]], // prettier-ignore
  FIGURES = ['0,1,2,4,5,6', '2,5', '0,2,3,4,6', '0,2,3,5,6', '1,2,3,5', '0,1,3,5,6', '0,1,3,4,5,6', '0,2,5', '0,1,2,3,4,5,6', '0,1,2,3,5,6'].map(on => on.split(',').map(Number)); // prettier-ignore

const thin = { ease: 0 },
  noEnds = [...OVER, ...UNDER];

// What a screen shows, laid on the face at z: a trace, bars, figures or nothing.
function lightUp(bench, shows, [x0, y0, x1, y1], z, chance, detail) {
  const { casing, plate } = bench,
    [wide, high] = [x1 - x0, y1 - y0];
  if (shows === 'trace') {
    const steps = detail ? 10 : 36,
      [turns, phase, tall] = [2 + Math.floor(chance() * 4), chance() * 6, high * (0.2 + chance() * 0.18)],
      square = chance() < 0.3,
      at = i => {
        const wave = Math.sin((i / steps) * turns * Math.PI * 2 + phase);
        return [x0 + (0.04 + (0.92 * i) / steps) * wide, (y0 + y1) / 2 + (square ? Math.sign(wave) : wave) * tall, z];
      };
    for (let i = 0; i < steps; i++) plate(at(i), at(i + 1), high * 0.022, 0.0008, { ...thin, across: [0, 1, 0] });
  } else if (shows === 'bars') {
    const count = detail ? 6 : 16;
    for (let i = 0; i < count; i++) {
      const left = x0 + ((i + 0.2) / count) * wide;
      casing([left, y0 + high * 0.05, z], [left + (wide / count) * 0.6, y0 + high * (0.1 + 0.8 * chance() * Math.sin(((i + 0.5) / count) * Math.PI)), z + 0.0008], thin); // prettier-ignore
    }
  } else if (shows === 'figures') {
    const count = Math.max(2, Math.min(6, Math.round((wide / high) * 1.7))),
      each = wide / count,
      [w, h, t] = [Math.min(each * 0.28, high * 0.24), high * 0.36, high * 0.07];
    for (let i = 0; i < count; i++) {
      const [mx, my] = [x0 + (i + 0.5) * each, (y0 + y1) / 2];
      for (const stroke of FIGURES[Math.floor(chance() * 10)]) {
        const [sx, sy, upright] = STROKES[stroke],
          [cx, cy, hw, hh] = [mx + sx * w, my + sy * h, upright ? t / 2 : w * 0.8, upright ? h * 0.42 : t / 2];
        casing([cx - hw, cy - hh, z], [cx + hw, cy + hh, z + 0.0008], thin);
      }
    }
  }
}

/**
 * A case for a bench: its screen at the left, knobs in rows beside it, sockets along its foot, feet under it and a handle over it. Joints:
 * `top`, `sockets` (each one's mouth, where a lead begins), `screen`.
 */
export const instrumentCase = definePart(
  'instrumentCase',
  {
    wide: [0.38, 0.08, 1.2, 'm'],
    deep: [0.3, 0.06, 1.2, 'm'],
    high: [0.19, 0.04, 1, 'm'],
    shows: ['trace'], // or 'bars', 'figures', null for a dark one
    screen: [0.5, 0, 1], // the share of its breadth that is screen; 0 for none
    knobs: [[2, 4]], // rows, and how many to a row
    sockets: [3, 0, 24],
    lamps: [2, 0, 24],
    handle: [true],
    foot: [0.015, 0, 0.1, 'm'],
    tilt: [0, 0, 0.5, 'radians'], // leaning back on a stay
    shine: [null], // what its screen shows is drawn in
    color: [CASE],
    face: [null],
  },
  (into, own) => {
    const { wide, deep, high, shows, screen, knobs, sockets, lamps, handle, foot, shine, color, detail } = own,
      chance = mulberry32(own.seed ^ 0x51ed),
      [x, z] = [wide / 2, deep / 2],
      top = foot + high,
      edge = Math.min(0.012, high * 0.1),
      mouths = sockets ? high * 0.22 : 0,
      [sx0, sx1] = [-x + edge * 1.5, -x + edge * 1.5 + (wide - edge * 3) * screen],
      [sy0, sy1] = [foot + edge * 1.6 + mouths * (screen > 0.75 ? 1 : 0.3), top - edge * 1.6],
      left = screen ? sx1 + edge : -x + edge * 1.5,
      [rows, across] = knobs,
      sock = Array.from({ length: sockets }, (_, i) => [screen > 0.75 ? ((i + 0.5) / sockets - 0.5) * wide * 0.8 : left + ((i + 0.5) / sockets) * (x - edge - left), foot + edge + mouths * 0.45]), // prettier-ignore
      size = Math.min(((x - edge - left) / across) * 0.62, ((sy1 - sy0 - mouths) / Math.max(1, rows)) * 0.6, 0.03);
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      casing([-x, foot, -z], [x, top, z - 0.004]);
      if (foot) for (const s of [-1, 1]) for (const t of [-1, 1]) casing([s * x * 0.8 - 0.012, 0, t * z * 0.75 - 0.012], [s * x * 0.8 + 0.012, foot, t * z * 0.75 + 0.012], { against: OVER, tone: 0.3 }); // prettier-ignore
      if (handle && !detail) tube([[-x * 0.4, top, 0], [-x * 0.4, top + 0.028, 0], [x * 0.4, top + 0.028, 0], [x * 0.4, top, 0]], { thick: 0.012, bend: 0.012, sunk: true, tone: 0.4 }); // prettier-ignore
    });
    within(into, 'iron', own, builder => {
      metalBench(builder, own, own.face ?? color).casing([-x + edge * 0.4, foot + edge * 0.4, z - 0.004], [x - edge * 0.4, top - edge * 0.4, z], { tone: own.face ? 1 : 1.12 }); // prettier-ignore
      if (detail > 1) return;
      const { tube, casing } = metalBench(builder, own, RUBBER);
      for (let r = 0; r < rows; r++)
        for (let i = 0; i < across; i++) {
          const kx = left + ((i + 0.5) / across) * (x - edge - left),
            ky = sy1 - ((r + 0.5) / rows) * (sy1 - sy0 - mouths);
          if (detail) casing([kx - size / 2, ky - size / 2, z], [kx + size / 2, ky + size / 2, z + 0.012], { ...thin, against: [[0, 0, -1]] });
          else tube([[kx, ky, z], [kx, ky, z + 0.014]], { thick: size * (0.75 + 0.5 * chance()), tone: 1 + chance() }); // prettier-ignore
        }
    });
    if (screen) within(into, 'polished', own, builder => metalBench(builder, own, DARK).casing([sx0, sy0, z], [sx1, sy1, z + 0.002], thin));
    if (screen && shows && detail < 2)
      within(into, 'glow', own, builder =>
        lightUp(
          metalBench(builder, own, shine ?? (shows === 'figures' ? FIGURE : TRACE)),
          shows,
          [sx0, sy0, sx1, sy1],
          z + 0.0025,
          chance,
          detail,
        ),
      );
    if (!detail) {
      for (const [i, [px, py]] of sock.entries())
        within(into, 'polished', own, builder => metalBench(builder, own, SOCKETS[i % SOCKETS.length]).tube([[px, py, z], [px, py, z + 0.012]], { thick: Math.min(0.014, mouths * 0.6) })); // prettier-ignore
      for (let i = 0; i < lamps; i++)
        within(into, 'glow', own, builder => {
          const [lx, ly] = [left + 0.008 + i * 0.012, top - edge * 1.1];
          metalBench(builder, own, LAMPS[Math.floor(chance() * LAMPS.length)]).casing([lx - 0.002, ly - 0.002, z], [lx + 0.002, ly + 0.002, z + 0.002], thin); // prettier-ignore
        });
    }
    return {
      top: standAt(own, [0, top, 0], wide, deep),
      sockets: sock.map(([px, py]) => standAt(own, [px, py, z + 0.012])),
      screen: screen ? standAt(own, [(sx0 + sx1) / 2, (sy0 + sy1) / 2, z + 0.003], sx1 - sx0, undefined, { high: sy1 - sy0 }) : undefined,
    };
  },
);

/** An upright frame for cases one above the other, open or with sides. Joints: `bays` (the foot of each place, as high as it is, with zero-based index `bay`), `top`. */
export const equipmentFrame = definePart(
  'equipmentFrame',
  {
    wide: [0.6, 0.2, 2, 'm'],
    deep: [0.6, 0.2, 1.5, 'm'],
    high: [1.9, 0.3, 4, 'm'],
    bays: [[2, 1, 1, 3, 1, 2, 1, 4]], // how high each place is beside the others, from the foot
    post: [0.05, 0.01, 0.2, 'm'],
    sides: [true],
    color: [0x2b2e30],
  },
  (into, own) => {
    const { wide, deep, high, bays, post, sides, color } = own,
      [x, z] = [wide / 2, deep / 2],
      [low, top] = [0.09, high - 0.05],
      whole = bays.reduce((sum, bay) => sum + bay, 0),
      joints = [];
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x, 0, -z], [x, low - 0.01, z], { tone: 0.8 });
      casing([-x, top, -z], [x, high, z]);
      for (const s of [-1, 1]) {
        for (const t of [-1, 1]) casing([Math.min(s * x, s * (x - post)), low - 0.01, Math.min(t * z, t * (z - post))], [Math.max(s * x, s * (x - post)), top, Math.max(t * z, t * (z - post))], { against: noEnds }); // prettier-ignore
        if (sides)
          casing([Math.min(s * x, s * (x - 0.01)), low, -z + post], [Math.max(s * x, s * (x - 0.01)), top, z - post], {
            against: noEnds,
            tone: 0.85,
          });
      }
    });
    let at = low;
    for (const bay of bays) {
      const tall = (bay / whole) * (top - low);
      joints.push({ ...standAt(own, [0, at, 0], wide - post * 2, deep - 0.04, { high: tall - 0.006 }), bay: joints.length });
      at += tall;
    }
    return { bays: joints, top: standAt(own, [0, high, 0], wide, deep) };
  },
);

// The glass bows out of the bezel even when the set is off.
function tubeGlass(builder, { detail }, x, y, z, half, color) {
  const across = [10, 6, 2][detail],
    rows = [8, 4, 2][detail],
    rise = Math.min(x, half) * 0.12;
  const vertices = [],
    triangles = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= across; i++) {
      const u = (2 * i) / across - 1,
        v = (2 * j) / rows - 1,
        first = vertices.length;
      const nx = (2 * rise * u * (1 - v * v)) / x,
        ny = (2 * rise * v * (1 - u * u)) / half,
        length = Math.hypot(nx, ny, 1);
      vertices.push([x * u, y + half * v, z + rise * (1 - u * u) * (1 - v * v), nx / length, ny / length, 1 / length, 1]);
      if (i && j) triangles.push(first - across - 2, first - across - 1, first, first - across - 2, first, first - 1);
    }
  writeShared(builder, vertices, triangles, C(color));
}

// Cords hang clear of the controls of the deck below.
function mediaUnit(into, own, unit, wide, high, deep) {
  const { kind, color = own.color, glass = DARK, cords = [] } = unit,
    x = wide / 2,
    z = deep / 2,
    monitor = kind === 'monitor',
    patch = kind === 'patch',
    sockets = [],
    socketCount = Math.max(4, Math.floor(wide / 0.023)),
    face = standAt(own, [0, high / 2, z], wide, undefined, { high });
  if (!monitor && !patch && kind !== 'deck') throw new TypeError(`Unknown rack unit "${kind}"`);
  within(into, 'iron', own, builder => {
    metalBench(builder, own, color).casing([-x, 0, -z], [x, high, z]);
    const { casing, tube } = metalBench(builder, own, RUBBER);
    if (patch) {
      for (let row = 0; row < 2; row++)
        for (let i = 0; i < socketCount; i++) {
          const cx = ((i + 0.5 - socketCount / 2) * wide * 0.94) / socketCount,
            cy = high * (0.7 - row * 0.4);
          sockets.push([cx, cy, z + 0.004]);
          if (!own.detail)
            tube(
              [
                [cx, cy, z],
                [cx, cy, z + 0.004],
              ],
              { thick: Math.min(0.012, high * 0.25) },
            );
        }
      if (own.detail)
        for (const row of [0.3, 0.7]) casing([-x * 0.94, high * (row - 0.08), z], [x * 0.94, high * (row + 0.08), z + 0.004], thin);
      return;
    }
    if (monitor) casing([-x * 0.93, high * 0.17, z], [x * 0.93, high * 0.95, z + 0.007], thin);
    else casing([-x * 0.86, high * 0.54, z], [x * 0.47, high * 0.85, z + 0.004], thin);
    if (own.detail > 1) return;
    const count = monitor ? 9 : 6,
      cy = high * (monitor ? 0.08 : 0.25);
    for (let i = 0; i < count; i++) {
      const cx = x * (-0.7 + (i * (monitor ? 1.4 : 1.05)) / (count - 1));
      casing([cx - x * 0.055, cy - high * 0.04, z], [cx + x * 0.055, cy + high * 0.04, z + 0.006], thin);
    }
    if (!monitor)
      tube(
        [
          [x * 0.73, cy * 1.6, z],
          [x * 0.73, cy * 1.6, z + 0.014],
        ],
        { thick: Math.min(high * 0.55, x * 0.36) },
      );
  });
  if (monitor) within(into, 'polished', own, builder => tubeGlass(builder, own, x * 0.85, high * 0.56, z + 0.007, high * 0.345, glass));
  if (patch)
    within(into, 'cloth', own, builder => {
      for (const [i, j, drop, tint = RUBBER] of cords) {
        if (!sockets[i] || !sockets[j] || i === j || !(drop > 0))
          throw new RangeError('A patch cord needs two different sockets and a positive drop');
        const [a, b] = sockets[i],
          [c, d] = sockets[j],
          front = z + 0.055 + drop * 0.18;
        metalBench(builder, own, tint).tube(
          [
            sockets[i],
            [a, b, front],
            [a, b - drop, front],
            [(a + c) / 2, (b + d) / 2 - drop * 1.15, front],
            [c, d - drop, front],
            [c, d, front],
            sockets[j],
          ],
          { thick: 0.007, bend: 0.04 },
        );
      }
    });
  return { face, sockets: sockets.map(p => standAt(own, p)) };
}

/**
 * A rack's machine, with joint `face`. Optional `units` lists its machines bottom up by the frame's bay, or the first for a loose unit.
 * Each entry takes `kind` ('monitor' with `glass`, 'deck', 'patch' with `cords`) and `color`. Patch `sockets` run from zero across the top
 * row then the bottom, one per 23 mm (at least four per row). A cord is [from, to, drop in metres, optional colour]. Omit a bay for a random face.
 */
export const rackUnit = definePart(
  'rackUnit',
  {
    wide: [null, 0.1, 2, 'm'],
    deep: [null, 0.1, 1.5, 'm'],
    high: [null, 0.02, 2, 'm'],
    units: [null],
    blank: [0.2, 0, 1], // how likely it is but a plate
    screens: [0.3, 0, 1],
    color: [0x3c4043],
  },
  (into, own) => {
    const { fits, blank, screens, color, detail } = own,
      [wide, deep, high] = [own.wide ?? fits?.wide ?? 0.5, own.deep ?? fits?.deep ?? 0.5, own.high ?? fits?.high ?? 0.15],
      unit = own.units?.[fits?.bay ?? 0];
    if (unit) return mediaUnit(into, own, unit, wide, high, deep);
    const chance = mulberry32(own.seed),
      [x, z] = [wide / 2, deep / 2],
      kind = chance(),
      bright = 0.7 + chance() * 1.1,
      columns = Math.round(wide / 0.022),
      rows = Math.max(1, Math.min(3, Math.floor(high / 0.05)));
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color);
      if (kind < blank || detail > 1) casing([-x, 0, z - 0.012], [x, high, z], { tone: bright });
      else {
        casing([-x, 0, -z], [x, high, z - 0.004], { tone: bright });
        for (const s of [-1, 1])
          casing([s * (x - 0.02) - 0.005, high * 0.15, z - 0.004], [s * (x - 0.02) + 0.005, high * 0.85, z + 0.02], { tone: 2 });
      }
    });
    const shows = kind > 1 - screens && high > 0.09;
    if (kind >= blank && !detail) {
      if (shows)
        within(into, 'polished', own, builder =>
          metalBench(builder, own, DARK).casing([-x + 0.05, high * 0.15, z - 0.004], [x * 0.2, high * 0.85, z], thin),
        );
      within(into, 'glow', own, builder => {
        if (shows) lightUp(metalBench(builder, own, TRACE), chance() < 0.5 ? 'bars' : 'trace', [-x + 0.055, high * 0.18, x * 0.18, high * 0.82], z + 0.0005, chance, 1); // prettier-ignore
        for (let i = 2; i < columns - 2; i++)
          for (let r = 0; r < rows; r++) {
            const [lx, ly] = [-x + (i + 0.5) * (wide / columns), high * ((r + 1) / (rows + 1))];
            if (chance() < 0.55 || (shows && lx < x * 0.25)) continue;
            metalBench(builder, own, LAMPS[Math.floor(chance() ** 2 * LAMPS.length)]).casing([lx - 0.0025, ly - 0.0015, z - 0.004], [lx + 0.0025, ly + 0.0015, z - 0.002], thin); // prettier-ignore
          }
      });
    }
    return { face: standAt(own, [0, high / 2, z], wide, undefined, { high }) };
  },
);

/**
 * A desk of sliders: strips side by side on a leaning field, each with its slider and its knobs, and a row of lit meters behind them. Joints:
 * `meters` (over which a screen may stand), `rest` (where hands lie).
 */
export const sliderDesk = definePart(
  'sliderDesk',
  {
    wide: [1, 0.15, 6, 'm'],
    deep: [0.62, 0.15, 2, 'm'],
    high: [0.16, 0.04, 0.6, 'm'], // at its back
    strips: [16, 1, 96],
    knobs: [5, 0, 16], // to a strip
    meters: [true],
    color: [0x33373a],
    cheek: [0x6b4a30], // its two sides
    caps: [[STEEL, 0xb94a3a, 0x3a6ea8, 0xd8b04a]], // the knobs', from the foot of a strip and again; the second is that of the last strips' sliders
    slide: [0xdad8d2], // the other sliders'
  },
  (into, own) => {
    const { wide, deep, high, strips, knobs, meters, color, cheek, caps, slide, detail } = own,
      chance = mulberry32(own.seed ^ 0xb0a7),
      [x, z] = [wide / 2, deep / 2],
      low = high * 0.32,
      back = meters ? -z + deep * 0.18 : -z,
      at = (px, share, lift = 0) => {
        const [y, pz, long] = [low + (high - low) * share, z + (back - z) * share, Math.hypot(high - low, z - back)];
        return [px, y + (lift * (z - back)) / long, pz + (lift * (high - low)) / long];
      },
      each = (wide - 0.05) / strips,
      middle = i => -x + 0.025 + (i + 0.5) * each;
    within(into, 'iron', own, builder => {
      const { plate, casing } = metalBench(builder, own, color);
      plate(at(0, 0, -0.01), at(0, 1, -0.01), wide - 0.03, 0.02);
      casing([-x + 0.02, 0, -z + 0.01], [x - 0.02, low - 0.02, z - 0.01], { tone: 0.7 });
      casing([-x + 0.02, low - 0.02, -z], [x - 0.02, high - 0.02, back], { tone: 0.8, against: UNDER });
      if (!detail) for (let i = 1; i < strips; i++) plate(at(-x + 0.025 + i * each, 0.03, 0.0004), at(-x + 0.025 + i * each, 0.97, 0.0004), 0.0015, 0.001, { ...thin, tone: 1.8 }); // prettier-ignore
      if (detail < 2) for (let i = 0; i < strips; i++) plate(at(middle(i), 0.06, 0.0005), at(middle(i), 0.4, 0.0005), Math.min(0.004, each * 0.14), 0.001, { ...thin, tone: 0.2 }); // prettier-ignore
    });
    within(into, 'wood', own, builder => {
      const { plate } = metalBench(builder, own, cheek);
      for (const s of [-1, 1]) {
        plate([s * (x - 0.01), low / 2, z], [s * (x - 0.01), high / 2, -z], 0.02, low * 1.3, { across: [1, 0, 0] });
        plate(at(s * (x - 0.01), 0, 0.004), at(s * (x - 0.01), 1, 0.004), 0.02, 0.03);
      }
    });
    if (detail < 2) {
      within(into, 'cloth', own, builder => {
        for (let i = 0; i < strips; i++) {
          const share = 0.1 + 0.26 * chance(),
            shown = i >= strips - Math.max(1, Math.round(strips / 8));
          metalBench(builder, own, shown ? caps[1 % caps.length] : slide).plate(at(middle(i), share - 0.022, 0.008), at(middle(i), share + 0.022, 0.008), Math.min(0.014, each * 0.5), 0.014, { ...thin, tone: 1 }); // prettier-ignore
          if (detail) continue;
          for (let k = 0; k < knobs; k++) {
            const up = 0.47 + (0.47 * (k + 0.5)) / knobs;
            metalBench(builder, own, caps[(k + (k > 2 ? 1 : 0)) % caps.length]).tube([at(middle(i), up, 0), at(middle(i), up, 0.014)], {
              thick: Math.min(0.013, each * 0.5),
            });
          }
        }
      });
    }
    if (meters)
      within(into, 'polished', own, builder =>
        metalBench(builder, own, DARK).casing([-x + 0.02, high - 0.02, -z], [x - 0.02, high + 0.05, -z + 0.03], { against: UNDER }),
      );
    if (meters && !detail)
      within(into, 'glow', own, builder => {
        for (let i = 0; i < strips; i++) {
          const full = 1 + Math.floor(chance() * 6);
          for (let k = 0; k < full; k++) metalBench(builder, own, k < 4 ? LAMPS[0] : LAMPS[3]).casing([middle(i) - each * 0.28, high - 0.008 + k * 0.008, -z + 0.03], [middle(i) + each * 0.28, high - 0.003 + k * 0.008, -z + 0.031], thin); // prettier-ignore
        }
      });
    return {
      meters: standAt(own, [0, high + (meters ? 0.05 : 0), -z + 0.015], wide, 0.03),
      rest: standAt(own, [0, low, z], wide),
    };
  },
);

/** A microphone at the end of a jointed arm that is clamped to a table's edge, or on a foot of its own. Joint: `mouth` (before which one speaks). */
export const armMicrophone = definePart(
  'armMicrophone',
  {
    high: [0.42, 0.05, 2, 'm'], // of its elbow over the table
    reach: [0.5, 0, 2, 'm'], // how far it comes forward; 0 for one straight on its foot
    foot: [0.12, 0.03, 0.6, 'm'],
    size: [0.055, 0.015, 0.2, 'm'], // the microphone, across
    foam: [true], // a cover of foam, or a bare grille
    lit: [false], // a red light on it: they are on the air
    color: [0x1d1f21],
    foamColor: [0x25272a],
  },
  (into, own) => {
    const { high, reach, foot, size, foam, lit, color, foamColor, detail } = own,
      z = reach ? -reach * 0.45 : 0,
      end = reach ? [0, high * 0.62, z + reach] : [0, high, 0];
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, color);
      tube([[0, 0, z], [0, 0.018, z]], { thick: foot, tone: 1.2 }); // prettier-ignore
      if (reach) {
        tube([[0, 0.018, z], [0, high, z - 0.04], end], { thick: 0.012, bend: 0.01 }); // prettier-ignore
        if (!detail) tube([[0.012, 0.06, z], [0.012, high * 0.96, z - 0.03]], { thick: 0.004 }); // prettier-ignore
        if (!detail) tube([[-0.016, high, z - 0.04], [0.016, high, z - 0.04]], { thick: 0.024 }); // prettier-ignore
      } else tube([[0, 0.018, 0], end], { thick: 0.012 }); // prettier-ignore
    });
    const tip = [end[0], end[1] - (reach ? size * 1.7 : -size * 1.4), end[2]];
    within(into, foam ? 'cloth' : 'polished', own, builder => {
      const { tube } = metalBench(builder, own, foam ? foamColor : STEEL),
        way = Math.sign(tip[1] - end[1]);
      for (const [from, to, thick] of [
        [-0.1, 0.1, 0.6],
        [0.08, 0.92, 1],
        [0.9, 1.06, 0.72],
      ]) // prettier-ignore
        tube(
          [
            [0, end[1] + way * size * 1.7 * from, end[2]],
            [0, end[1] + way * size * 1.7 * to, end[2]],
          ],
          { thick: size * thick },
        );
    });
    if (lit)
      within(into, 'glow', own, builder => metalBench(builder, own, LAMPS[3]).tube([[0, end[1] - 0.004, end[2]], [0, end[1] + 0.006, end[2]]], { thick: size * 0.7, sunk: false })); // prettier-ignore
    return { mouth: standAt(own, [0, (end[1] + tip[1]) / 2, end[2] + size / 2]) };
  },
);
