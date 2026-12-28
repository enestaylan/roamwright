/**
 * A tray and what lies on it: the tray itself, the settings of a meal in their places, a pile of trays, and the trolley the used ones are
 * pushed into. Each stands upright at its joint, x across and the eater's side to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { cutlery, tray } from 'roamwright/geometry/props/tray-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { places } = tray(into, { wide: 0.46, deep: 0.36, color: 0x6b4a34 });
 * cutlery(into, { at: places[3].at }); // a fork, a knife and a spoon beside the plates
 * ```
 *
 * @level part
 * @need a tray with a meal on it, a pile of trays, or a trolley for the used ones
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { FACES, standAt, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { flatPiece } from './timber.js';
import { C } from '../builder/primitives.js';

const CORNER = 0.16, // of a tray's depth: the radius of its corners
  RIM = 0.012; // metres its rim stands up

// A rectangle with round corners, as `flatPiece` takes an outline.
function eased(wide, deep, radius, steps) {
  const outline = [],
    [x, z] = [wide / 2 - radius, deep / 2 - radius];
  for (const [quarter, cx, cz] of [
    [0, x, z],
    [1, x, -z],
    [2, -x, -z],
    [3, -x, z],
  ])
    for (let i = 0; i <= steps; i++) {
      const angle = (quarter + i / steps) * (Math.PI / 2);
      outline.push([cx + Math.sin(angle) * radius, cz + Math.cos(angle) * radius]);
    }
  return outline;
}

/**
 * A tray with a rim, its corners round. With `count` a pile of them, each a little out of line. Joints: `top` (the floor of the uppermost),
 * `places`: where a meal stands on it, the main plate, the bowl, the small plate, the cutlery, the cup, the bread.
 */
export const tray = definePart(
  'tray',
  {
    wide: [0.45, 0.1, 2, 'm'],
    deep: [0.35, 0.1, 1.5, 'm'],
    count: [1, 1, 60],
    pitch: [0.011, 0.002, 0.1, 'm'], // from one to the next in a pile
    strewn: [0.006, 0, 0.1, 'm'], // how far one lies out of line
    of: ['cloth'], // moulded, matt; 'polished' for steel, 'wood'
    color: [0x7a5a42],
  },
  (into, own) => {
    const { wide, deep, count, pitch, strewn, of, color, seed, detail } = own,
      chance = mulberry32(seed),
      outline = eased(wide, deep, deep * CORNER, detail ? 1 : 4),
      lip = eased(wide - 0.012, deep - 0.012, deep * CORNER - 0.006, detail ? 1 : 4),
      tone = C(color),
      thick = 0.004;
    for (let i = 0; i < count; i++) {
      const last = i === count - 1,
        at = standAt(own, [count > 1 ? (chance() - 0.5) * strewn : 0, i * pitch, count > 1 ? (chance() - 0.5) * strewn : 0]).at;
      within(into, of, { at, bone: own.bone }, builder => {
        flatPiece(builder, outline, { low: 0, high: last ? thick : pitch * 0.86, ease: 0.0015, tone: 0.9 + 0.12 * chance() }, tone);
        if (!last) return;
        // the rim of the one that is seen: a band of slanting faces round its edge
        const n = outline.length;
        for (let k = 0; k < n; k++) {
          const [a, b] = [outline[k], outline[(k + 1) % n]],
            [c, d] = [lip[k], lip[(k + 1) % n]],
            long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            [nx, nz] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long],
            quad = (p, q, r, s, normal, bright) => {
              for (const [x, y, z] of [p, q, r, p, r, s]) builder.raw(x, y, z, ...normal, ...tone.map(value => value * bright));
            };
          quad([a[0], thick * 0.5, a[1]], [b[0], thick * 0.5, b[1]], [b[0], RIM, b[1]], [a[0], RIM, a[1]], [nx, 0, nz], 1);
          quad([a[0], RIM, a[1]], [b[0], RIM, b[1]], [d[0], RIM, d[1]], [c[0], RIM, c[1]], [0, 1, 0], 1.12);
          quad([d[0], thick, d[1]], [c[0], thick, c[1]], [c[0], RIM, c[1]], [d[0], RIM, d[1]], [-nx, 0, -nz], 0.85);
        }
      });
    }
    const floor = (count - 1) * pitch + thick,
      place = (x, z, across) => standAt(own, [x * wide, floor, z * deep], across, across);
    return {
      top: standAt(own, [0, floor, 0], wide - 0.03, deep - 0.03),
      places: [place(-0.14, 0.14, 0.23), place(-0.2, -0.27, 0.13), place(0.13, -0.26, 0.13), place(0.2, 0.17, 0.1), place(0.36, -0.27, 0.075), place(0.36, 0.13, 0.08)], // prettier-ignore
    };
  },
);

// A flat oval, a little hollow, along z: the bowl of a spoon. `sink` is how deep.
function hollow(builder, [x, y, z], wide, long, sink, sides, color) {
  const corners = [],
    triangles = [];
  for (const up of [1, -1]) {
    const first = corners.length;
    corners.push([x, y - sink + up * 0.0004, z, 0, up, 0, 0.8]);
    for (const [ring, share] of [
      [0.6, 0.75],
      [1, 0],
    ])
      for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * Math.PI * 2,
          [cx, cz] = [Math.cos(angle), Math.sin(angle)],
          lean = (sink / wide) * 2.4 * ring,
          size = Math.hypot(1, lean);
        corners.push([x + cx * ring * wide * 0.5, y - sink * share + up * 0.0004, z + cz * ring * long * 0.5, (-cx * lean * up) / size, up / size, (-cz * lean * up) / size, ring < 1 ? 0.9 : 1.05]); // prettier-ignore
      }
    for (let i = 0; i < sides; i++) {
      const [a, b] = [first + 1 + i, first + 1 + ((i + 1) % sides)],
        faces = [
          [first, b, a],
          [a, b, b + sides],
          [a, b + sides, a + sides],
        ];
      for (const [p, q, r] of faces) triangles.push(...(up > 0 ? [p, q, r] : [p, r, q]));
    }
  }
  writeShared(builder, corners, triangles, color);
}

// One piece lying along z, its handle to +z, `long` from end to end.
function piece(builder, own, name, x, y, long, color) {
  const { plate } = metalBench(builder, own, color),
    half = long / 2,
    slim = long * 0.04,
    thick = long * 0.012,
    ease = 0,
    neck = name === 'knife' ? 0 : -half + long * 0.3,
    bar = (from, to, wide) => plate([x, y, from], [x, y, to], wide, thick, { ease });
  bar(half, half * 0.3, slim * 1.7);
  bar(half * 0.3, neck, slim * 1.27);
  if (own.detail > 1) return bar(neck, -half, long * (name === 'knife' ? 0.07 : 0.12));
  if (name === 'knife') return bar(neck, -half, long * 0.085);
  if (name === 'spoon') return hollow(builder, [x, y + thick * 0.4, -half + long * 0.15], long * 0.2, long * 0.3, long * 0.035, own.detail ? 8 : 16, C(color)); // prettier-ignore
  bar(neck, -half + long * 0.2, long * 0.06);
  for (let i = 0; i < 4; i++) {
    const at = x + (i - 1.5) * long * 0.034;
    plate([at, y, -half + long * 0.205], [at, y + long * 0.012, -half], long * 0.017, thick * 0.8, { ease });
  }
  return undefined;
}

/** A fork, a knife and a spoon side by side, on a folded napkin or bare (`napkin: false`); `pieces` says which, from the left. Joint: `top`. */
export const cutlery = definePart(
  'cutlery',
  { long: [0.2, 0.05, 1, 'm'], pieces: [['fork', 'knife', 'spoon']], napkin: [0xe9e6de], color: [STEEL] },
  (into, own) => {
    const { long, pieces, napkin, color } = own,
      apart = long * 0.2,
      wide = apart * pieces.length;
    if (napkin !== false)
      within(into, 'cloth', own, builder =>
        metalBench(builder, own, napkin).casing([-wide * 0.5, 0, -long * 0.42], [wide * 0.5, 0.003, long * 0.42], { tone: 1 }),
      );
    within(into, 'polished', own, builder => {
      for (const [i, name] of pieces.entries())
        piece(builder, own, name, (i - (pieces.length - 1) / 2) * apart, long * 0.035 + 0.003, long, color);
    });
    return { top: standAt(own, [0, 0.006, 0], wide, long) };
  },
);

/** Pieces of cutlery of one kind lying loose on one another, as in a box they are taken from. They lie in what they are given to `fit`. */
export const looseCutlery = definePart(
  'looseCutlery',
  {
    of: ['fork'], // or 'knife', 'spoon'
    count: [26, 1, 300],
    long: [0.2, 0.05, 1, 'm'],
    wide: [null, 0.02, 3, 'm'],
    deep: [null, 0.05, 3, 'm'],
    stray: [0.14, 0, 3.2, 'radians'], // how far from straight they lie
    color: [STEEL],
  },
  (into, own) => {
    const { of, count, long, fits, stray, color, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.18,
      deep = own.deep ?? fits?.deep ?? long * 1.3,
      chance = mulberry32(own.seed),
      across = Math.max(1, Math.floor(wide / (long * 0.13))),
      rows = Math.max(1, Math.floor(deep / (long * 1.08))),
      shown = detail > 1 ? Math.ceil(count / 2) : count,
      layer = long * 0.022;
    let top = 0;
    for (let i = 0; i < shown; i++) {
      const high = Math.floor(i / (across * rows)),
        y = high * layer,
        x = ((i % across) + 0.5 + (chance() - 0.5) * 0.7 + (high % 2) * 0.3) * (wide / across) - wide / 2,
        row = (Math.floor(i / across) % rows) + 0.5,
        z = (row / rows - 0.5) * deep + (chance() - 0.5) * Math.max(0, deep / rows - long) * 0.8,
        inside = Math.max(-wide / 2 + long * 0.08, Math.min(wide / 2 - long * 0.08, x)),
        turn = (chance() - 0.5) * 2 * Math.min(stray, stray * 0.4 + (wide / 2 - Math.abs(inside)) / long);
      within(into, 'polished', { ...own, at: standAt(own, [inside, y, z], undefined, undefined, { turn }).at }, builder =>
        piece(builder, own, of, 0, long * 0.035, long, color),
      );
      top = y + layer;
    }
    return { top: standAt(own, [0, top, 0], wide, deep) };
  },
);

/**
 * A trolley with ledges for trays, on wheels, its sides closed or open; some of its trays are in it. Joints: `trays` (one on each ledge,
 * from the lowest), `top`.
 */
export const trayTrolley = definePart(
  'trayTrolley',
  {
    wide: [0.52, 0.2, 2, 'm'], // between its sides; as wide as a tray and a little
    deep: [0.62, 0.2, 2, 'm'],
    high: [1.65, 0.4, 3, 'm'],
    ledges: [10, 1, 40],
    columns: [1, 1, 6],
    wheel: [0.1, 0.02, 0.5, 'm'],
    closed: [true], // plates for sides in place of a frame of pipes
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, ledges, columns, wheel, closed, color, detail } = own,
      foot = wheel + 0.05,
      sides = Array.from({ length: columns + 1 }, (_, i) => (i - columns / 2) * wide),
      gap = (high - foot - 0.12) / ledges;
    within(into, 'polished', own, builder => {
      const { casing, tube, plate } = metalBench(builder, own, color),
        [x, z] = [(columns * wide) / 2, deep / 2];
      casing([-x, foot - 0.03, -z], [x, foot, z]);
      casing([-x, high - 0.03, -z], [x, high, z]);
      for (const side of sides) {
        if (closed) casing([side - 0.008, foot, -z + 0.004], [side + 0.008, high - 0.03, z - 0.004], { against: [[0, 1, 0], [0, -1, 0]] }); // prettier-ignore
        else for (const s of [-1, 1]) tube([[side, foot, s * (z - 0.02)], [side, high - 0.03, s * (z - 0.02)]], { thick: 0.024, sunk: true }); // prettier-ignore
      }
      if (detail < 2)
        for (let column = 0; column < columns; column++)
          for (let i = 0; i < ledges; i++)
            for (const s of [-1, 1]) {
              const ledge = (column - columns / 2 + 0.5) * wide + s * (wide / 2 - 0.022),
                y = foot + 0.05 + i * gap;
              plate([ledge, y, -z + 0.02], [ledge, y, z - 0.02], 0.028, 0.003, { against: FACES });
            }
      for (const s of [-1, 1]) tube([[s * x, high - 0.25, z], [s * x, high - 0.25, z + 0.06], [s * x, high - 0.6, z + 0.06], [s * x, high - 0.6, z]], { thick: 0.02, bend: 0.03 }); // prettier-ignore
    });
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, RUBBER);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const [x, z] = [sx * ((columns * wide) / 2 - 0.05), sz * (deep / 2 - 0.07)],
            r = wheel / 2;
          if (detail) casing([x - 0.012, 0, z - r], [x + 0.012, wheel, z + r]);
          else {
            const ring = Array.from({ length: 12 }, (_, i) => [x, r + Math.cos((i / 12) * Math.PI * 2) * (r - 0.012), z + Math.sin((i / 12) * Math.PI * 2) * (r - 0.012)]); // prettier-ignore
            tube(ring, { thick: 0.024, closed: true });
            tube([[x - 0.014, r, z], [x + 0.014, r, z]], { thick: r }); // prettier-ignore
          }
          casing([x - 0.02, wheel * 0.55, z - 0.015], [x + 0.02, foot - 0.03, z + 0.015]);
        }
    });
    return {
      trays: Array.from({ length: ledges * columns }, (_, i) => {
        const column = Math.floor(i / ledges);
        return standAt(own, [(column - columns / 2 + 0.5) * wide, foot + 0.055 + (i % ledges) * gap, 0], wide - 0.05, deep - 0.05, {
          high: gap - 0.01,
        });
      }),
      top: standAt(own, [0, high, 0], columns * wide, deep),
    };
  },
);
