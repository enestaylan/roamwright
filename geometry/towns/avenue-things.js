/**
 * What stands on the pavements of a great city's avenue: boxes that sell newspapers, a newsstand with its magazines, steel fences that hold a crowd back, a stair down to the
 * underground railway, the shed of planks and poles under a house that is being mended, a striped stack that carries steam over the road. Kinds of `buildFitting`, each by its
 * numbers. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { stairHole, stairSolid } from 'roamwright/geometry/towns/avenue-things.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces(),
 *   stair = { kind: 'subwayStair', x: 8, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, long: 6.5, name: 'SUBWAY' };
 * buildFitting(faces, { kind: 'newsstand', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3, name: 'NEWS  SNACKS' });
 * buildFitting(faces, { kind: 'humpSign', x: 2, y: 0, z: 0, ax: 1, az: 0, pick: 0.2, name: 'HUMP' });
 * buildFitting(faces, { kind: 'crossingSign', x: 5, y: 0, z: 0, ax: 0, az: 1, pick: 0, wide: 0.64, foot: 1.75 });
 * buildFitting(faces, stair);
 * const holes = [stairHole(stair)]; // what `layGround` is to leave open for it
 * const solids = [stairSolid(stair)]; // and what `addHouses` is to keep visitors out of
 * ```
 *
 * @level part
 * @need pedestrian crossing and speed hump signs, a newsstand, newspaper boxes, crowd barriers, a subway entrance, a sidewalk shed, a steam stack
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { layRound } from '../builder/city-round.js';
import { roundLine } from '../builder/city-tube.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layWriting, textWidth } from './sign-letters.js';

const RED_BORDER = 0xa5372e,
  STRIPE = 0xf3c74c,
  BLUE_PLATE = 0x254988,
  IRON = C(0x2b2f31),
  STEEL = C(0x9a9c9c),
  CONCRETE = C(0x7f7c75),
  TILES = C(0xd8d5ca),
  CURB = C(0x8b8880),
  TUBES = C(0x8b8f91),
  PLANKS = C(0x8d7a5c),
  SHADE = C(0x15171a), // under a seat
  WHITE = [0.8, 0.79, 0.75],
  DARK = [0.012, 0.012, 0.013],
  LIT = [1, 0.93, 0.8],
  COVERS = [0xb8322c, 0x2c5f9e, 0xe0b03a, 0x2f8a5c, 0xd9d4c8, 0x7a3a86, 0xe07a34, 0x1f2a38, 0x58a7b8].map(colour => C(colour)),
  BOXES = [0xb3282d, 0x2456a0, 0xd9a624, 0x2f7d4a, 0x8a8d8f, 0xd9601f].map(colour => C(colour));

const chanceOf = pick => {
  const hash = createHash(Math.floor(pick * 9973));
  return (a, b = 0) => hash(a, b, 0);
};

// Writing in the middle of a board, as large as it goes.
function write(faces, text, [u0, u1], [v0, v1], out, share = 0.62) {
  const high = Math.min((v1 - v0) * share, ((u1 - u0) * 0.9) / textWidth(text));
  layWriting(faces, text, { u: (u0 + u1 - textWidth(text) * high) / 2, v: (v0 + v1 - high) / 2, high, out, pen: 0.14, steps: 6 });
}

const HALL = { long: 1.9, high: 2.3, aside: 3.4, wear: 0.16, tile: 15, band: [1.35, 1.65] }; // under the pavement beyond a stair's foot: how far on, how high, how far to the side it turns

// The frame of a wall across a stair, looking back up it, at `u`; its own left to right run as the stair's `out`.
const acrossAt = (faces, u) => {
  const { ax, az, nx, nz } = faces.frame,
    [x, y, z] = faces.point(u, 0, 0);
  return { ...faces.frame, x, y, z, ax: nx, az: nz, nx: -ax, nz: -az };
};

// Where a stair arrives: tiled walls down both its sides, a hall under the pavement beyond the hole, and a way out of it round the corner, so that nobody sees an end.
function stairFoot(faces, { from, u, out, down, band, below }) {
  const { frame, view } = faces,
    { long, high, aside, wear, tile } = HALL,
    [end, top, side] = [u + long, high - down, out + aside],
    stripe = HALL.band.map(up => up - down),
    tiles = () => faces.use(SURFACE.tile, TILES, wear, tile),
    // a wall from its left end to its right, `[u, out]` each, as seen from within, with the band round it
    wall = ([u0, o0], [u1, o1], up, isBanded = true) => {
      const sheet = (low, to, off = 0) => {
        const far = Math.hypot(u1 - u0, o1 - o0),
          [du, dv] = [(-(o1 - o0) / far) * off, ((u1 - u0) / far) * off];
        faces.face([[u0 + du, low, o0 + dv], [u1 + du, low, o1 + dv], [u0 + du, to, o0 + dv], [u1 + du, to, o1 + dv]]); // prettier-ignore
      };
      tiles();
      sheet(-down, up);
      if (!isBanded) return;
      faces.use(SURFACE.tile, band, wear, 5);
      sheet(...stripe, 0.012);
    };
  faces.use(SURFACE.concrete, CONCRETE, 0.6);
  faces.slab([from, end], [-down - 0.02, -down], [-out, out], SIDE.top);
  faces.slab([u, end], [-down - 0.02, -down], [out, side], SIDE.top);
  // beside the steps, up to the pavement
  wall([-u, -out], [u, -out], 0, false);
  wall([u, out], [-u, out], 0, false);
  // the hall and its turn
  wall([u, -out], [end, -out], top);
  wall([end, -out], [end, side], top);
  wall([end, side], [u, side], top);
  wall([u, side], [u, out], top);
  faces.use(SURFACE.paint, WHITE, 0.2);
  faces.slab([u, end], [top, top + 0.12], [-out, side], SIDE.top + SIDE.bottom);
  // a lamp along the middle and one round the corner
  faces.use(SURFACE.signal, LIT, 0);
  faces.slab([u + 0.3, end - 0.3], [top - 0.07, top - 0.01], [-0.07, 0.07], SIDE.all - SIDE.top);
  faces.slab([u + long / 2 - 0.07, u + long / 2 + 0.07], [top - 0.07, top - 0.01], [out + 0.5, side - 0.5], SIDE.all - SIDE.top);
  // the wall over the way in, and on the one behind it which way it goes
  const across = acrossAt(faces, u);
  faces.place(across, view);
  tiles();
  faces.panel(-out, top, out, 0, 0);
  const board = [top + 0.2, top + 0.56],
    signs = [-out + 0.12, out - 0.12];
  faces.use(SURFACE.paint, DARK, 0.1);
  faces.slab(signs, board, [0, 0.05], SIDE.noBack);
  faces.use(SURFACE.paint, WHITE, 0.05);
  write(faces, below, signs, board, 0.054);
  const arrow = [stripe[1] + 0.08, stripe[1] + 0.36];
  faces.use(SURFACE.paint, DARK, 0.1);
  faces.slab([-0.55, 0.55], arrow, [-long, 0.03 - long], SIDE.noBack);
  faces.use(SURFACE.paint, WHITE, 0.05);
  const middle = (arrow[0] + arrow[1]) / 2,
    off = 0.036 - long;
  faces.panel(-0.4, middle - 0.02, 0.36, middle + 0.02, off);
  faces.face([[0.36, middle, off], [0.42, middle, off], [0.22, middle + 0.13, off], [0.28, middle + 0.13, off]]); // prettier-ignore
  faces.face([[0.22, middle - 0.13, off], [0.28, middle - 0.13, off], [0.36, middle, off], [0.42, middle, off]]); // prettier-ignore
  faces.place(frame, view);
}

const STAIR = { long: 6, wide: 1.7, down: 3.2, rise: 0.17, rail: 1.05 };

/**
 * What a ground leaves open for a {@link AVENUE_THINGS | subwayStair}. The stair's own row says its `y`, the height of the pavement round it, for the ground there is the hole's.
 *
 * @param {{ x: number, z: number, ax: number, az: number, long?: number, wide?: number, down?: number }} item Its row, as `buildFitting` takes it: where its middle is and which way it runs,
 *   how `long` and `wide` it is and how far `down` it goes, metres.
 * @returns {import('../ground/laid-ground.js').GroundHole}
 */
export function stairHole({ x, z, ax, az, long = STAIR.long, wide = STAIR.wide, down = STAIR.down }) {
  const at = (u, out) => [x + ax * u - az * out, z + az * u + ax * out];
  return {
    points: [at(-long / 2, -wide / 2), at(long / 2, -wide / 2), at(long / 2, wide / 2), at(-long / 2, wide / 2)],
    y: -down,
    open: true,
  };
}

/**
 * What keeps a visitor out of a {@link AVENUE_THINGS | subwayStair}, for `addHouses`: its hall leads nowhere, so they stand at its railings and at its mouth and look down.
 *
 * @param {{ x: number, z: number, ax: number, az: number, y?: number, long?: number, wide?: number, down?: number }} item Its row, as {@link stairHole} takes it, and its `y`.
 * @returns {{ points: number[][], y0: number, y1: number }}
 */
export function stairSolid({ y = 0, ...item }) {
  const { points, y: foot } = stairHole(item);
  return { points, y0: y + foot, y1: y + STAIR.rail };
}

// The folded edge and bare galvanised back are the same whatever the outline or the marking.
function foldedPlate(faces, rim, mid, inset, border, field) {
  const at = ([u, v], scale, out) => [u * scale, mid + (v - mid) * scale, out];
  for (let i = 1; i < rim.length; i++) {
    const a = rim[i - 1],
      b = rim[i];
    faces.use(SURFACE.metal, STEEL, 0.4);
    faces.face([at(b, 1, 0.032), at(a, 1, 0.032), [0, mid, 0.032], [0, mid, 0.032]]);
    faces.face([at(a, 1, 0.032), at(b, 1, 0.032), at(a, 1, 0.05), at(b, 1, 0.05)]);
    faces.use(SURFACE.paint, border, 0.28);
    faces.face([at(a, 1, 0.05), at(b, 1, 0.05), at(a, inset, 0.05), at(b, inset, 0.05)]);
    faces.use(SURFACE.paint, field, 0.24);
    faces.face([at(a, inset, 0.05), at(b, inset, 0.05), [0, mid, 0.05], [0, mid, 0.05]]);
  }
}

// The printed strokes are fractions of the plate, so the figure fits the triangle on smaller streets too.
function pedestrian(faces, wide, foot) {
  const at = (x, y, out = 0.057) => [wide * x, foot + wide * y, out],
    stroke = (x, y, u, v, thick, out) => {
      const k = thick / Math.hypot(u - x, v - y),
        dx = (y - v) * k,
        dy = (u - x) * k;
      faces.face([at(x - dx, y - dy, out), at(u - dx, v - dy, out), at(x + dx, y + dy, out), at(u + dx, v + dy, out)]);
    };
  faces.use(SURFACE.paint, WHITE, 0.16);
  const top = at(0, 0.87, 0.053);
  faces.face([at(-0.4, 0.15, 0.053), at(0.4, 0.15, 0.053), top, top]);
  faces.use(SURFACE.paint, DARK, 0.15);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.137,
      u = i * 0.102;
    faces.face([at(x - 0.039, 0.18), at(x + 0.039, 0.18), at(u - 0.024, 0.26), at(u + 0.024, 0.26)]);
  }
  const head = at(-0.028, 0.625);
  for (let i = 0; i < 12; i++) {
    const edge = a => at(-0.028 + 0.046 * Math.cos(a), 0.625 + 0.046 * Math.sin(a));
    faces.face([head, edge((i * Math.PI) / 6), edge(((i + 1) * Math.PI) / 6), head]);
  }
  stroke(-0.02, 0.56, 0.025, 0.41, 0.04);
  stroke(-0.028, 0.54, -0.135, 0.422, 0.02, 0.059);
  stroke(0, 0.54, 0.113, 0.435, 0.02, 0.059);
  stroke(0.018, 0.43, -0.102, 0.277, 0.026, 0.061);
  stroke(0.033, 0.43, 0.138, 0.278, 0.026, 0.063);
}

/** What each kind is built by: the faces, their frame set, and the row of what is told of it. */
export const AVENUE_THINGS = Object.freeze({
  /** A blue disc over a striped hazard board at the nose of an island. `fork` for a choice of straight on or right. `wide` is the diameter in metres, `up` to its centre. */
  islandSign(faces, { wide = 0.62, up = 1.72, plate = BLUE_PLATE, stripe = STRIPE, fork = false }) {
    const centre = [0, up, 0.034],
      normal = [0, 0, 1],
      radius = wide / 2,
      half = wide * 0.43,
      top = up - radius - 0.025;
    faces.use(SURFACE.metal, STEEL, 0.38);
    faces.drum([0, -0.08, 0], up + 0.14, [0.034, 0.034]);
    layRound(
      faces,
      centre,
      normal,
      [
        [0, 0],
        [radius, 0],
        [radius, 0.028],
      ],
      28,
    );
    faces.use(SURFACE.paint, C(plate), 0.19);
    layRound(
      faces,
      centre,
      normal,
      [
        [radius, 0.028],
        [0, 0.028],
      ],
      28,
    );
    faces.use(SURFACE.paint, DARK, 0.23);
    faces.slab([-half, half], [top - 3 * half, top], [0.034, 0.06], SIDE.all);
    faces.use(SURFACE.paint, C(stripe), 0.22);
    for (const row of [0, 1, 2]) {
      const mark = (u, v) => [u * half, top - (row + v) * half, 0.063];
      for (const side of fork ? [-1, 1] : [1]) {
        const start = fork ? 0 : -1;
        faces.face([
          mark(side * start, side > 0 ? 0.56 : 0.08),
          mark(side, side > 0 ? 1 : 0.52),
          mark(side * start, side > 0 ? 0.08 : 0.56),
          mark(side, side > 0 ? 0.52 : 1),
        ]);
      }
    }
    faces.use(SURFACE.paint, WHITE, 0.12);
    const arrow = (x, y, dx, dy, length) => {
      const at = (u, v) => [(x + dx * u - dy * v) * radius, up + (y + dy * u + dx * v) * radius, 0.065];
      faces.face([at(-length, -0.09), at(-0.28, -0.09), at(-length, 0.09), at(-0.28, 0.09)]);
      faces.face([at(-0.34, -0.31), at(0, 0), at(-0.34, 0.31), at(0, 0)]);
    };
    if (fork) {
      arrow(-0.24, 0.82, 0, 1, 1.57);
      arrow(0.76, 0, 1, 0, 1);
    } else arrow(0.57, -0.57, Math.SQRT1_2, -Math.SQRT1_2, 1.53);
  },
  /** A pedestrian crossing. Square side `wide` and lower edge height `foot` in metres, `plate` in sRGB. */
  crossingSign(faces, { wide = 0.66, foot = 1.72, plate = BLUE_PLATE }) {
    const high = foot + wide,
      half = wide / 2,
      edge = [
        [0, foot, 0],
        [half, foot, 0],
        [half, high, 0],
        [-half, high, 0],
        [-half, foot, 0],
        [0, foot, 0],
      ];
    faces.use(SURFACE.metal, TUBES, 0.48);
    faces.drum([0, 0, 0], foot + wide * 0.85, [0.032, 0.032]);
    foldedPlate(faces, roundLine(edge, wide * 0.07, 0.4), foot + half, 0.93, WHITE, C(plate));
    pedestrian(faces, wide, foot);
  },
  /** A speed hump warning with a rounded triangular rim. `wide` is the side in metres, `foot` the height of its base. Optional `name` on the plate below. `border` and `plate` are sRGB. */
  humpSign(faces, { wide = 0.9, foot = 1.62, name, border = RED_BORDER, plate = BLUE_PLATE }) {
    const red = C(border),
      high = (wide * Math.sqrt(3)) / 2,
      mid = foot + high / 3,
      edge = [
        [0, foot, 0],
        [wide / 2, foot, 0],
        [0, foot + high, 0],
        [-wide / 2, foot, 0],
        [0, foot, 0],
      ],
      rim = roundLine(edge, wide * 0.064, 0.38);
    faces.use(SURFACE.metal, TUBES, 0.48);
    faces.drum([0, 0, 0], mid + high * 0.25, [0.032, 0.032]);
    foldedPlate(faces, rim, mid, 0.74, red, WHITE);
    const silhouette = u => [wide * u, foot + high * (0.22 + 0.16 * Math.max(0, 1 - (u / 0.155) ** 2) ** 2), 0.054];
    faces.use(SURFACE.paint, DARK, 0.22);
    for (let i = -10; i < 10; i++) {
      const a = silhouette(i * 0.022),
        b = silhouette((i + 1) * 0.022);
      faces.face([[a[0], foot + high * 0.16, a[2]], [b[0], foot + high * 0.16, b[2]], a, b]);
    }
    if (!name) return;
    const across = [-0.46 * wide, 0.46 * wide],
      board = [foot - 0.28 * wide, foot - 0.04 * wide];
    faces.use(SURFACE.metal, STEEL, 0.45);
    faces.slab(across, board, [0.032, 0.05], SIDE.all);
    faces.use(SURFACE.paint, C(plate), 0.28);
    faces.panel(across[0] + 0.01, board[0] + 0.01, across[1] - 0.01, board[1] - 0.01, 0.053);
    faces.use(SURFACE.paint, WHITE, 0.18);
    write(faces, name, across, board, 0.057);
  },
  /** Boxes on a foot that sell newspapers, `count` in a row, each of a colour of its own; a few lean. */
  paperBoxes(faces, { count = 4, pick }) {
    const chance = chanceOf(pick);
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * 0.53,
        out = 0.05 * (chance(i, 1) - 0.5),
        paint = BOXES[Math.floor(chance(i, 2) * BOXES.length)],
        front = out + 0.2;
      faces.use(SURFACE.metal, IRON, 0.7);
      faces.slab([u - 0.17, u + 0.17], [0, 0.05], [out - 0.16, out + 0.16], SIDE.all);
      faces.slab([u - 0.05, u + 0.05], [0.05, 0.42], [out - 0.05, out + 0.05], SIDE.all);
      faces.use(SURFACE.paint, paint, 0.35 + 0.5 * chance(i, 3));
      faces.slab([u - 0.23, u + 0.23], [0.42, 1.04], [out - 0.2, front], SIDE.all);
      // a head that slopes back, with the slot and the name on it
      faces.face([[u - 0.23, 1.04, front], [u + 0.23, 1.04, front], [u - 0.23, 1.24, out + 0.02], [u + 0.23, 1.24, out + 0.02]]); // prettier-ignore
      faces.slab([u - 0.23, u + 0.23], [1.04, 1.24], [out - 0.2, out + 0.02], SIDE.noBack);
      // behind its pane the paper of the day, now and then none is left
      faces.use(SURFACE.paint, DARK, 0.1);
      faces.panel(u - 0.19, 0.5, u + 0.19, 0.94, front + 0.002);
      if (chance(i, 4) < 0.8) {
        faces.use(SURFACE.paint, WHITE, 0.2);
        faces.panel(u - 0.16, 0.56, u + 0.16, 0.9, front + 0.004);
        faces.use(SURFACE.paint, COVERS[Math.floor(chance(i, 5) * COVERS.length)], 0.1);
        faces.panel(u - 0.13, 0.6 + 0.1 * chance(i, 6), u + 0.13, 0.76, front + 0.006);
        faces.use(SURFACE.paint, IRON, 0.1);
        faces.panel(u - 0.13, 0.81, u + 0.13, 0.86, front + 0.006);
      }
      faces.use(SURFACE.steel, STEEL, 0.4);
      faces.slab([u - 0.1, u + 0.1], [0.96, 0.99], [front, front + 0.03], SIDE.all);
    }
  },
  /** A stand of steel and glass, `size` its length and depth, metres, open to the pavement over a counter, its walls full of magazines, its `name` over them. */
  newsstand(faces, { size: [long, deep] = [3.8, 1.8], high = 2.55, name = 'NEWS', paint = 0x2b3a35, pick }) {
    const chance = chanceOf(pick),
      [u, out] = [long / 2, deep / 2],
      coat = () => faces.use(SURFACE.paint, C(paint), 0.4);
    coat();
    faces.slab([-u, u], [0, high], [-out, -out + 0.06], SIDE.all);
    for (const side of [-1, 1]) faces.slab(side < 0 ? [-u, -u + 0.06] : [u - 0.06, u], [0, high], [-out, out], SIDE.all);
    faces.slab([-u, u], [0, 0.86], [out - 0.5, out], SIDE.all);
    faces.slab([-u - 0.25, u + 0.25], [high, high + 0.12], [-out - 0.1, out + 0.75], SIDE.all);
    faces.slab([-u, u], [high - 0.42, high], [out - 0.06, out], SIDE.all);
    faces.use(SURFACE.lamp, LIT, 0.45);
    faces.slab([-u + 0.2, u - 0.2], [high - 0.03, high - 0.01], [-out + 0.3, out - 0.3], SIDE.bottom);
    faces.slab([-u, u], [high - 0.02, high], [out + 0.3, out + 0.42], SIDE.bottom);
    faces.use(SURFACE.lamp, [0.95, 0.9, 0.78], 0.2);
    write(faces, name, [-u, u], [high - 0.42, high], out + 0.006);
    // covers in rows: behind who sells, under the counter's edge and on both its ends
    const rack = (put, wide, [low, top], salt) => {
      const [w, h] = [0.215, 0.285];
      for (let row = 0; low + (row + 1) * h < top; row++)
        for (let k = 0; (k + 1) * w < wide; k++) {
          const seed = row * 61 + k + salt;
          if (chance(seed, 1) < 0.06) continue;
          put(k * w + 0.012, low + row * h, w - 0.022, h - 0.03, seed);
        }
    };
    const cover = (place, seed) => {
      faces.use(SURFACE.paint, COVERS[Math.floor(chance(seed, 2) * COVERS.length)], 0.05);
      place(0, 0, 1, 1, 0);
      faces.use(SURFACE.paint, COVERS[Math.floor(chance(seed, 3) * COVERS.length)], 0.05);
      place(0.14, 0.08, 0.86, 0.3 + 0.36 * chance(seed, 4), 0.002);
      faces.use(SURFACE.paint, chance(seed, 5) < 0.6 ? WHITE : DARK, 0.05);
      place(0.08, 0.8, 0.5 + 0.42 * chance(seed, 6), 0.93, 0.002);
    };
    rack((a, v, w, h, seed) => cover((x0, y0, x1, y1, off) => faces.panel(-u + 0.1 + a + x0 * w, v + y0 * h, -u + 0.1 + a + x1 * w, v + y1 * h, -out + 0.075 + off), seed), long - 0.2, [0.9, high - 0.5], 0); // prettier-ignore
    rack((a, v, w, h, seed) => cover((x0, y0, x1, y1, off) => faces.panel(-u + 0.05 + a + x0 * w, v + y0 * h, -u + 0.05 + a + x1 * w, v + y1 * h, out + 0.012 + off), seed), long - 0.1, [0.2, 0.84], 500); // prettier-ignore
    // what lies on the counter: sweets in their boxes, a pile of papers, bottles in ice
    for (let k = 0; k * 0.3 < long - 0.4; k++) {
      const at = -u + 0.2 + k * 0.3;
      faces.use(SURFACE.paint, COVERS[Math.floor(chance(k, 9) * COVERS.length)], 0.1);
      faces.slab([at, at + 0.24], [0.86, 0.9 + 0.1 * chance(k, 10)], [out - 0.34, out - 0.06], SIDE.all - SIDE.bottom);
    }
  },
  /** Fences of steel bars on flat feet, hooked one into another: `count` of them, each `long` metres. */
  crowdFence(faces, { count = 3, long = 2.3, high = 1.08, pick }) {
    const chance = chanceOf(pick);
    faces.use(SURFACE.steel, STEEL, 0.5);
    for (let i = 0; i < count; i++) {
      const from = (i - count / 2) * (long + 0.05),
        to = from + long,
        out = 0.05 * (chance(i, 1) - 0.5);
      for (const v of [0.18, high]) faces.bar([from, v, out], [to, v, out], 0.019);
      for (const u of [from, to]) faces.bar([u, 0.18, out], [u, high, out], 0.019);
      for (let k = 1; k * 0.115 < long; k++) faces.bar([from + k * 0.115, 0.18, out], [from + k * 0.115, high, out], 0.007);
      for (const u of [from + 0.35, to - 0.35]) {
        faces.bar([u, 0.18, out], [u, 0.03, out], 0.016);
        faces.slab([u - 0.03, u + 0.03], [0, 0.012], [out - 0.3, out + 0.3], SIDE.noBack);
      }
    }
  },
  /**
   * A stair down to the underground railway, `long` and `wide`, metres, going `down` towards the end its row looks along: railings round it, a lit sign with its `name`, two globes; at its foot
   * a tiled hall with a band of the globes' colour, a lamp and a sign that says what is `below`, which turns off to one side.
   */
  subwayStair(
    faces,
    { long = STAIR.long, wide = STAIR.wide, down = STAIR.down, name = 'SUBWAY', below = 'TRAINS', paint = 0x23493a, globes = 0x2f9a5c },
  ) {
    const [u, out] = [long / 2, wide / 2],
      steps = Math.ceil(down / STAIR.rise),
      rise = down / steps,
      deep = Math.min(0.29, long / steps);
    faces.use(SURFACE.concrete, CONCRETE, 0.8);
    for (let k = 0; k < steps; k++) {
      const [from, up] = [-u + k * deep, -(k + 1) * rise];
      faces.slab([from, from + deep], [up - 0.02, up], [-out, out], SIDE.top);
      faces.face([[from, up, out], [from, up, -out], [from, up + rise, out], [from, up + rise, -out]]); // prettier-ignore
    }
    stairFoot(faces, { from: -u + steps * deep, u, out, down, band: C(globes), below });
    // a kerb of stone, and the railing on it but where one goes in
    faces.use(SURFACE.granite, CURB, 0.6);
    for (const side of [-1, 1])
      faces.slab([-u, u + 0.16], [0, 0.16], side < 0 ? [-out - 0.16, -out] : [out, out + 0.16], SIDE.all - SIDE.bottom);
    faces.slab([u, u + 0.16], [0, 0.16], [-out, out], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.paint, C(paint), 0.45);
    const { rail } = STAIR,
      fence = ([u0, o0], [u1, o1]) => {
        const far = Math.hypot(u1 - u0, o1 - o0),
          many = Math.round(far / 0.13);
        for (const v of [0.26, rail]) faces.bar([u0, v, o0], [u1, v, o1], 0.022);
        for (let k = 0; k <= many; k++) {
          const [a, b] = [u0 + ((u1 - u0) * k) / many, o0 + ((o1 - o0) * k) / many];
          faces.bar([a, k % 10 ? 0.26 : 0.16, b], [a, k % 10 ? rail : rail + 0.1, b], k % 10 ? 0.008 : 0.028);
        }
      };
    for (const side of [-1, 1]) fence([-u, side * (out + 0.08)], [u + 0.08, side * (out + 0.08)]);
    fence([u + 0.08, -out - 0.08], [u + 0.08, out + 0.08]);
    for (const side of [-1, 1]) {
      const at = [-u, side * (out + 0.08)];
      faces.use(SURFACE.paint, C(paint), 0.45);
      faces.drum([at[0], 0.16, at[1]], 2.3, [0.05, 0.04], { capped: false });
      faces.use(SURFACE.lamp, C(globes), 0.35);
      faces.drum([at[0], 2.46, at[1]], 0.14, [0.09, 0.17], { capped: false });
      faces.drum([at[0], 2.6, at[1]], 0.14, [0.17, 0.08]);
    }
    // its name on the long side towards the road and over the way in
    const board = [-u + 0.5, -u + 2.7];
    faces.use(SURFACE.paint, DARK, 0.2);
    faces.slab(board, [rail - 0.42, rail - 0.02], [out + 0.1, out + 0.14], SIDE.all);
    faces.use(SURFACE.paint, WHITE, 0.1);
    write(faces, name, board, [rail - 0.42, rail - 0.02], out + 0.144);
  },
  /** A roof of planks over a pavement on steel poles, while the house beside it is mended: `size` its length and depth, metres. */
  pavementShed(faces, { size: [long, deep] = [12, 3], high = 3, paint = 0x2f5a46 }) {
    const [u, out] = [long / 2, deep / 2],
      bays = Math.max(1, Math.round(long / 2.4));
    faces.use(SURFACE.steel, TUBES, 0.7);
    for (let i = 0; i <= bays; i++) {
      const at = -u + (long * i) / bays;
      for (const side of [-1, 1]) {
        faces.bar([at, 0, side * (out - 0.15)], [at, high, side * (out - 0.15)], 0.03);
        faces.slab([at - 0.11, at + 0.11], [0, 0.02], [side * (out - 0.15) - 0.11, side * (out - 0.15) + 0.11], SIDE.noBack);
        if (i === bays) continue;
        const next = at + long / bays;
        faces.bar([at, high - 0.9, side * (out - 0.15)], [next, high - 0.05, side * (out - 0.15)], 0.016);
        faces.bar([next, high - 0.9, side * (out - 0.15)], [at, high - 0.05, side * (out - 0.15)], 0.016);
      }
      faces.slab([at - 0.05, at + 0.05], [high, high + 0.16], [-out, out], SIDE.all);
    }
    faces.use(SURFACE.wood, PLANKS, 0.7);
    faces.slab([-u, u], [high + 0.16, high + 0.22], [-out, out], SIDE.all);
    faces.use(SURFACE.paint, C(paint), 0.6);
    faces.slab([-u, u], [high + 0.1, high + 1.15], [out, out + 0.03], SIDE.all);
    for (const side of [-1, 1])
      faces.slab(side < 0 ? [-u - 0.03, -u] : [u, u + 0.03], [high + 0.1, high + 1.15], [-out, out + 0.03], SIDE.all);
    faces.use(SURFACE.lamp, LIT, 0.35);
    for (let i = 0; i < bays; i++)
      faces.slab([-u + (long * (i + 0.3)) / bays, -u + (long * (i + 0.7)) / bays], [high + 0.05, high + 0.09], [-0.05, 0.05], SIDE.all);
  },
  /** A slim pillar to call from and to charge a telephone at, a picture alight on both its broad sides. */
  callPillar(faces, { high = 2.9, wide = 0.86, deep = 0.28, pick }) {
    const chance = chanceOf(pick),
      [u, out] = [wide / 2, deep / 2];
    faces.use(SURFACE.metal, STEEL, 0.25);
    faces.slab([-u, u], [0, 0.7], [-out, out], SIDE.all);
    faces.use(SURFACE.paint, SHADE, 0.1);
    faces.slab([-u, u], [0.7, high], [-out, out], SIDE.all);
    for (const side of [1, -1]) {
      const face = ([u0, v0, u1, v1], off) => {
          const at = side * (out + off);
          faces.face(side > 0 ? [[u0, v0, at], [u1, v0, at], [u0, v1, at], [u1, v1, at]] : [[u1, v0, at], [u0, v0, at], [u1, v1, at], [u0, v1, at]]); // prettier-ignore
        },
        ground = COVERS[Math.floor(chance(side, 1) * COVERS.length)];
      faces.use(
        SURFACE.signal,
        ground.map(value => 0.12 + value * 0.8),
        0.1,
      );
      face([-u + 0.06, 0.98, u - 0.06, high - 0.1], 0.004);
      faces.use(SURFACE.signal, LIT, 0.1);
      face([-u + 0.14, high - 0.62, -u + 0.14 + (wide - 0.28) * (0.5 + 0.5 * chance(side, 2)), high - 0.5], 0.008);
      face([-u + 0.14, high - 0.76, -u + 0.14 + (wide - 0.28) * (0.3 + 0.5 * chance(side, 3)), high - 0.7], 0.008);
      faces.use(SURFACE.signal, COVERS[Math.floor(chance(side, 4) * COVERS.length)], 0.1);
      face([-u + 0.2, 1.16, u - 0.2, 1.16 + 0.7 * (0.6 + 0.4 * chance(side, 5))], 0.008);
    }
  },
  /** A stack that lets steam out over the heads of those who drive, `high` metres, striped. */
  steamStack(faces, { high = 3, wide = 0.42, paint = 0xe8641f }) {
    faces.use(SURFACE.metal, IRON, 0.8);
    faces.drum([0, 0, 0], 0.1, [wide * 0.95, wide * 0.8]);
    const bands = 6;
    for (let i = 0; i < bands; i++) {
      faces.use(SURFACE.paint, i % 2 ? WHITE : C(paint), 0.6);
      faces.drum([0, 0.1 + (i * (high - 0.1)) / bands, 0], (high - 0.1) / bands, [wide / 2, wide / 2], { capped: false });
    }
    faces.use(SURFACE.paint, DARK, 0);
    faces.drum([0, high - 0.02, 0], 0.01, [wide / 2 - 0.02, wide / 2 - 0.02]);
  },
});
