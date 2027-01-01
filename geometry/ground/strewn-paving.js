/**
 * What lies on paving that people use: leaves under the trees and blown together along kerbs and steps, weeds that came up in the joints there, chewing gum trodden flat, cigarette
 * ends, a ticket or a cup, and the stains of years, darker where things drip and stand. Numbers for two meshes; `createStrewnPaving` (rendering/land/strewn-paving.js) draws them.
 *
 * ```js
 * import { strewPaving } from 'roamwright/geometry/ground/strewn-paving.js';
 *
 * const { things, films } = strewPaving({
 *   groundAt: () => 0,
 *   leaves: [{ x: 4, z: 2, reach: 5, count: 200, colours: [0x7a3325, 0x9a5a2c] }], // under a tree
 *   kerbs: [{ line: [[-20, 9], [20, 9]], each: 6, reach: 0.5 }], // leaves blown against it, so many a metre
 *   weeds: [{ line: [[-20, 9], [20, 9]], each: 0.3 }], // and what grows at its foot
 *   trodden: [{ points: [[-20, -9], [20, -9], [20, 9], [-20, 9]], gum: 0.5, ends: 0.05, papers: 0.004, stains: 0.03 }], // so many a square metre
 * });
 * ```
 *
 * @level part
 * @need fallen leaves, weeds in the joints of a kerb, chewing gum, cigarette ends, scraps and stains on a square, a pavement or a platform
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { roomier } from '../../math/numbers/array-room.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { C } from '../builder/primitives.js';

const LYING = 0.004, // metres over the paving
  // half a leaf of five points, from its stalk to its tip, by its own length
  LEAF = [[0, 0], [0.16, 0.02], [0.42, 0.1], [0.3, 0.26], [0.5, 0.52], [0.24, 0.56], [0.12, 0.72], [0, 1]], // prettier-ignore
  OVAL = [[0, 0], [0.14, 0.12], [0.24, 0.36], [0.22, 0.62], [0.1, 0.86], [0, 1]], // prettier-ignore
  PLAIN = [[0, 0], [0.26, 0.45], [0, 1]], // prettier-ignore
  SHAPES = { lobed: LEAF, oval: OVAL, plain: PLAIN },
  PAPERS = [0xe8e6de, 0xd8d3c4, 0xc7d3da, 0xd9c7a2],
  GREYS = [0x4d4b48, 0x5c5955, 0x77736b, 0xa39d92], // of gum, the older the darker
  SPOTS = { oil: 0x2f2c28, pale: 0x8f8a80 },
  WEEDS = [0x6f7f3a, 0x7f8a48, 0x5e7034, 0xa39a5c, 0xb3a46a], // green where the rain stands, straw where it does not
  CIGARETTE = { filter: 0xb9803f, paper: 0xdedacd };

// A road can carry hundreds of thousands of blades. Grow the mesh itself so a second
// copy of every corner never has to fit in the page's heap while the trees are made.
function sheet(channels) {
  let position = new Float32Array(0),
    color = new Float32Array(0),
    index = new Uint32Array(0),
    vertices = 0,
    used = 0;
  return {
    /** Corners `[x, y, z]` and their colours, and the triangles of them. */
    lay(points, tones, corners) {
      const end = vertices + points.length;
      if (end * 3 > position.length) {
        const room = Math.max(256, end, (position.length / 3) * 2);
        position = roomier(position, room * 3);
        color = roomier(color, room * channels);
      }
      if (used + corners.length > index.length) index = roomier(index, Math.max(768, used + corners.length, index.length * 2));
      for (const corner of corners) index[used++] = vertices + corner;
      for (let i = 0; i < points.length; i++) {
        position.set(points[i], vertices * 3);
        color.set(tones[i], vertices * channels);
        vertices++;
      }
    },
    arrays() {
      return { position: roomier(position, vertices * 3), color: roomier(color, vertices * channels), index: roomier(index, used) };
    },
  };
}

/**
 * @param {object} o
 * @param {(x: number, z: number) => number} o.groundAt How high the paving lies.
 * @param {(x: number, z: number) => boolean} [o.isOpen] Whether something may lie there: nothing does in a pool or on a road.
 * @param {{ x: number, z: number, reach: number, count: number, colours?: number[], long?: number, shape?: 'lobed' | 'oval' | 'plain' }[]} [o.leaves=[]] Trees: `count` leaves, most of them near
 *   the trunk, few past `reach` metres. `long` is the length of one, 0.1 m if not said; `plain` ones have four faces, for the many of a long road.
 * @param {{ line: number[][], each: number, reach?: number, colours?: number[], long?: number, shape?: string }[]} [o.kerbs=[]] Lines that leaves are blown against, `each` a metre,
 *   on both sides within `reach` (0.4 m), and gathered in heaps.
 * @param {{ line: number[][], each: number, reach?: number, tall?: number, colours?: number[] }[]} [o.weeds=[]] Lines, joints or the foot of a kerb, where small weeds and grass came up: `each`
 *   a metre in patches, within `reach` metres on both sides (0.06 m), the tallest `tall` metres (0.16 m).
 * @param {{ points: number[][], gum?: number, ends?: number, papers?: number, stains?: number }[]} [o.trodden=[]] Ground people use, and how many of each lie on a square metre of it.
 * @param {{ x: number, z: number, reach: number, dark?: number, colour?: number }[]} [o.stains=[]] Single stains: under a bin, a bench, a spout; `dark` 0 to 1.
 * @param {number} [o.seed=1]
 * @returns {{ things: { position: Float32Array, color: Float32Array, index: Uint32Array }, films: { position: Float32Array, color: Float32Array, index: Uint32Array }, count: number }} `things` lie on the
 *   paving, their colours linear; `films` are in it, their colours with a fourth number, how much they cover.
 */
export const strewPaving = o => atOnce(strewPavingWork(o));

/**
 * The same as work in steps, a line of it at a time, for what is laid while somebody walks about.
 *
 * @param {object} o As {@link strewPaving} takes it.
 * @returns {Generator<unknown, object>} For `overFrames`; returns what it gives.
 */
export function* strewPavingWork(o) {
  const { groundAt, isOpen = () => true, leaves = [], kerbs = [], weeds = [], trodden = [], stains = [], seed = 1 } = o;
  const random = mulberry32(seed * 131 + 17),
    things = sheet(3),
    films = sheet(4),
    { cos, sin, sqrt, log, max, min, floor, hypot } = Math,
    pick = list => list[floor(random() * list.length)],
    // a bell's worth of straying, of one metre
    stray = () => sqrt(-2 * log(max(1e-6, random()))) * cos(TAU * random());
  let count = 0;
  const leaf = (x, z, { colours = [0x7b5a2e, 0x8f6b33, 0x6e4a2a, 0xa8853c], long = 0.1, shape = 'lobed' }) => {
    if (!isOpen(x, z)) return;
    const half = SHAPES[shape],
      turn = random() * TAU,
      [across, along] = [cos(turn), sin(turn)],
      size = long * (0.7 + 0.6 * random()),
      curl = (random() * 0.9 - 0.15) * size,
      tip = (random() - 0.4) * 0.5 * size,
      y = groundAt(x, z) + LYING + random() * 0.006,
      own = C(pick(colours)),
      light = 0.65 + 0.6 * random(),
      put = (u, v) => [
        x + (u * across + (v - 0.5) * along) * size,
        y + max(0, curl * u * u * 2 + tip * (v - 0.4) * (v - 0.4)),
        z + ((v - 0.5) * across - u * along) * size,
      ],
      points = half.flatMap(([u, v]) => (u ? [put(-u, v), put(0, v), put(u, v)] : [put(0, v)])),
      tones = half.flatMap(([u]) => (u ? [0.94, 1.12, 0.94] : [1])).map(tone => own.map(value => value * light * tone)),
      corners = [];
    // rows of three between the stalk and the tip
    const row = i => 1 + (i - 1) * 3,
      last = row(half.length - 1);
    corners.push(0, 1, 2, 0, 2, 3); // prettier-ignore
    for (let i = 1; i < half.length - 2; i++) {
      const [a, b] = [row(i), row(i + 1)];
      corners.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); // prettier-ignore
    }
    corners.push(last - 3, last, last - 2, last - 2, last, last - 1);
    things.lay(points, tones, corners);
    count++;
  };
  // a tuft of blades that lean out of one crack, some of them lying nearly flat
  const weed = (x, z, { tall = 0.16, colours = WEEDS }) => {
    if (!isOpen(x, z)) return;
    const own = C(pick(colours)),
      high = tall * (0.3 + 0.7 * random() ** 2),
      y = groundAt(x, z);
    for (let blades = 4 + floor(random() * 6); blades > 0; blades--) {
      const turn = random() * TAU,
        [u, w] = [cos(turn), sin(turn)],
        long = high * (0.55 + 0.6 * random()),
        lean = 0.25 + 1.05 * random(),
        broad = 0.004 + 0.007 * random(),
        [bend, end] = [long * sin(lean) * 0.4, long * sin(lean)],
        [knee, top] = [long * cos(lean * 0.55) * 0.62, long * cos(lean)],
        light = 0.75 + 0.5 * random(),
        root = own.map(value => value * light * 0.75),
        tip = own.map(value => value * light * 1.55),
        at = (out, side, up) => [x + u * out - w * side, y + up, z + w * out + u * side];
      things.lay(
        [at(0.004, -broad, 0), at(0.004, broad, 0), at(bend, -broad, knee), at(bend, broad, knee), at(end, 0, top)],
        [root, root, tip, tip, tip],
        [0, 1, 2, 1, 3, 2, 2, 3, 4],
      );
    }
    count++;
  };
  const blot = (x, z, reach, tone, dark, rough = 0.35) => {
    // a stain ends before what is not paving
    const round = reach > 0.1 ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]; // prettier-ignore
    if (!round.every(([u, w]) => isOpen(x + u * reach, z + w * reach))) return;
    const sides = reach > 0.1 ? 18 : 7,
      own = Array.from({ length: 4 }, () => [random() * TAU, rough * (0.3 + 0.7 * random())]),
      rim = k => 1 + own.reduce((sum, [phase, much], i) => sum + (sin((k / sides) * TAU * (i + 2) + phase) * much) / (i + 2), 0),
      turn = random() * TAU,
      long = 0.8 + 0.4 * random(),
      ring = share =>
        Array.from({ length: sides }, (_, k) => {
          const way = (k / sides) * TAU,
            [u, w] = [cos(way) * reach * share * rim(k) * long, (sin(way) * reach * share * rim(k)) / long],
            [px, pz] = [x + u * cos(turn) - w * sin(turn), z + u * sin(turn) + w * cos(turn)];
          return [px, groundAt(px, pz) + LYING * 0.6, pz];
        }),
      clear = [...tone, 0],
      full = [...tone, dark],
      corners = [];
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      corners.push(0, 1 + next, 1 + k, 1 + k, 1 + next, 1 + sides + k, 1 + next, 1 + sides + next, 1 + sides + k);
    }
    films.lay(
      [[x, groundAt(x, z) + LYING * 0.6, z], ...ring(0.62), ...ring(1)],
      [
        full,
        ...Array.from({ length: sides }, () => [...tone, dark * (0.7 + 0.3 * random())]),
        ...Array.from({ length: sides }, () => clear),
      ],
      corners,
    );
    count++;
  };
  for (const tree of leaves)
    for (let i = 0; i < tree.count; i++) {
      const [u, w] = [stray() * tree.reach * 0.5, stray() * tree.reach * 0.5];
      leaf(tree.x + u, tree.z + w, tree);
    }
  // so many a metre of a line, most of them gathered in a few places of each stretch
  const along = ({ line, each, reach }, lay) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
        long = hypot(bx - ax, bz - az),
        heaps = Array.from({ length: max(1, floor(long / 2.5)) }, () => [random(), 0.15 + 0.5 * random()]);
      // (a short stretch has its share too)
      for (let n = random(); n < long * each; n++) {
        const [at, broad] = pick(heaps),
          t = random() < 0.65 ? min(1, max(0, at + (stray() * broad) / long)) : random(),
          off = stray() * reach * 0.5;
        lay(ax + (bx - ax) * t + ((bz - az) / long) * off, az + (bz - az) * t - ((bx - ax) / long) * off);
      }
    }
  };
  for (const { line, each, reach = 0.4, ...kind } of kerbs) {
    along({ line, each, reach }, (x, z) => leaf(x, z, kind));
    yield;
  }
  for (const { line, each, reach = 0.06, ...kind } of weeds) {
    along({ line, each, reach }, (x, z) => weed(x, z, kind));
    yield;
  }
  for (const { points, gum = 0, ends = 0, papers = 0, stains: spots = 0 } of trodden) {
    const [xs, zs] = [points.map(([x]) => x), points.map(([, z]) => z)],
      [x0, x1, z0, z1] = [min(...xs), max(...xs), min(...zs), max(...zs)],
      strewn = (density, lay) => {
        for (let i = 0; i < density * (x1 - x0) * (z1 - z0); i++) {
          const [x, z] = [x0 + random() * (x1 - x0), z0 + random() * (z1 - z0)];
          if (insidePolygon(points, x, z) && isOpen(x, z)) lay(x, z);
        }
      };
    strewn(spots, (x, z) => blot(x, z, 0.12 + 0.75 * random() ** 3, C(random() < 0.75 ? SPOTS.oil : SPOTS.pale), 0.1 + 0.22 * random()));
    strewn(gum, (x, z) => blot(x, z, 0.009 + 0.016 * random(), C(pick(GREYS)), 0.55 + 0.35 * random(), 0.2));
    strewn(ends, (x, z) => {
      const turn = (random() * TAU) / 2,
        [u, w] = [cos(turn), sin(turn)],
        y = groundAt(x, z) + LYING,
        at = (along, across, up) => [x + u * along - w * across, y + up, z + w * along + u * across],
        filter = C(CIGARETTE.filter),
        white = C(CIGARETTE.paper);
      const ring = along => [at(along, -0.004, 0), at(along, 0, 0.006), at(along, 0.004, 0)];
      things.lay([...ring(-0.014), ...ring(-0.002), ...ring(0.012)], [filter, filter, filter, filter, white, white, white, white, white], [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4, 3, 4, 6, 4, 7, 6, 4, 5, 7, 5, 8, 7]); // prettier-ignore
      count++;
    });
    strewn(papers, (x, z) => {
      const turn = random() * TAU,
        [wide, long] = [0.03 + 0.05 * random(), 0.05 + 0.07 * random()],
        tone = C(pick(PAPERS)),
        y = groundAt(x, z) + LYING,
        at = (u, w, up) => [x + cos(turn) * u - sin(turn) * w, y + up * random(), z + sin(turn) * u + cos(turn) * w];
      things.lay([at(-wide, -long, 0.02), at(wide, -long, 0.004), at(-wide, 0, 0.004), at(wide, 0, 0.012), at(-wide, long, 0.004), at(wide, long, 0.025)], Array.from({ length: 6 }, () => tone), [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]); // prettier-ignore
      count++;
    });
  }
  for (const { x, z, reach, dark = 0.3, colour = 0x2b2824 } of stains) blot(x, z, reach, C(colour), dark);
  return { things: things.arrays(), films: films.arrays(), count };
}

/**
 * Numbers for a mesh in the squares its faces begin in, so that what lies far off, or behind whoever looks, is not drawn.
 *
 * @param {{ position: Float32Array, color: Float32Array, index: Uint32Array }} sheet As `strewPaving` gives them, three numbers a corner each.
 * @param {number} size Metres of a square's side.
 * @returns {{ x: number, z: number, position: Float32Array, color: Float32Array, index: Uint32Array }[]} `x, z` the middle of each square, which its corners are told from.
 */
export function inSquares({ position, color, index }, size) {
  const squares = new Map(),
    { floor } = Math,
    COLUMNS = 1e5;
  for (let i = 0; i < index.length; i += 3) {
    const at = index[i] * 3,
      [k, j] = [floor(position[at] / size), floor(position[at + 2] / size)],
      key = k * COLUMNS + j;
    let square = squares.get(key);
    if (!square) squares.set(key, (square = { x: (k + 0.5) * size, z: (j + 0.5) * size, from: [] }));
    square.from.push(index[i], index[i + 1], index[i + 2]);
  }
  const own = new Uint32Array(position.length / 3), // which corner of its square each is
    held = new Uint32Array(own.length); // and of which square, from 1
  let order = 0;
  return [...squares.values()].map(({ x, z, from }) => {
    const corners = [],
      faces = new Uint32Array(from.length);
    order++;
    from.forEach((corner, i) => {
      if (held[corner] !== order) {
        held[corner] = order;
        own[corner] = corners.push(corner) - 1;
      }
      faces[i] = own[corner];
    });
    const [places, tones] = [new Float32Array(corners.length * 3), new Float32Array(corners.length * 3)];
    corners.forEach((corner, i) => {
      for (let axis = 0; axis < 3; axis++) {
        places[i * 3 + axis] = position[corner * 3 + axis] - (axis ? (axis > 1 ? z : 0) : x);
        tones[i * 3 + axis] = color[corner * 3 + axis];
      }
    });
    return { x, z, position: places, color: tones, index: faces };
  });
}
