/**
 * The guard house at the gate of a campus, a hospital, a works or an estate of today, and the cabinets its barriers turn in. Unlike the glazed `porterHut` it is a small building: walls of render or
 * of stone in courses with bands, windows and a door where they are told, a broad board over the front with the name and a shield, a roof that falls to the back, and a platform with steps if it stands higher than
 * its drive. Each is a fitting, made by its name with `buildFitting` (street-fittings.js). Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { GUARD_HOUSE } from 'roamwright/geometry/towns/guard-house.js';
 *
 * const faces = new CityFaces();
 * GUARD_HOUSE.guardHouse(faces, { windows: { front: [[0.1, 0.9]] }, doors: { left: [[0.1, 0.3]] }, board: { text: 'North Campus', badge: 'shield' } });
 * GUARD_HOUSE.barrierCabinet(new CityFaces(), { beacon: 0xd8281c, cameras: { side: -1, apart: 0.36 } });
 * ```
 *
 * @level part
 * @need a guard house with a name board at the gate of a campus or a works, and the cabinets of its barriers
 * @module
 */
import { rectangleCorners } from '../../math/plane/rectangles.js';
import { layRound } from '../builder/city-round.js';
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layWriting, textWidth } from './sign-letters.js';

const SHIELD = [
  [0.02, 0],
  [0.3, 0.18],
  [0.45, 0.48],
  [0.4, 0.94],
  [0.42, 1],
]; // half its breadth and how far up, shares of its height

/**
 * The parts of its form that are groups of their own; metres.
 * @typedef {object} NameBoard A box over the front that stands out from the wall, from the heads of the windows to the roof.
 * @property {string} [text] The name, as `layWriting` draws it. @property {number} [high=0.9] @property {number} [out=0.35] How far it stands out of the front. @property {number} [round=0] How far it goes on round both corners.
 * @property {number} [colour=0xf1efea] @property {number} [ink=0x23408e] sRGB. @property {'shield' | null} [badge] A shield before the name. @property {number[]} [badgeColours=[0x3d5fb0, 0xc23a34]] Its field and its band.
 */
/**
 * @typedef {object} GuardPlatform What it stands on, higher than its drive.
 * @property {number} high Metres. @property {number[]} [out=[0.3, 0.3, 0.3, 0.3]] How far it stands out before the front, the right, the back and the left. @property {number} [colour=0xa9a59b] sRGB.
 * @property {{ side: 'front' | 'right' | 'back' | 'left', at: number, wide: number, count?: number, tread?: number } | null} [steps] A flight down from its edge: `at` its middle along that side, metres from the side's middle to the right of who looks at it.
 * @property {{ high?: number, colour?: number, gap?: number, thick?: number } | null} [rail] A railing of upright bars, `gap` from one to the next and `thick` half of one, along its edge, wherever one could step off it: not at the steps, nor where the wall stands close behind.
 */

// A side of the house as whoever stands before it sees it: `lay` sets a block from `u` left to right, `v` up and `out` of the wall.
function wallsOf(slab, half, front, floor) {
  const flip = ([a, b]) => [-b, -a],
    from = (edge, [a, b]) => [edge + a, edge + b],
    lift = ([a, b]) => [a + floor, b + floor];
  return {
    front: { long: 2 * half, lay: (u, v, out) => slab(u, lift(v), from(front, out)) },
    back: { long: 2 * half, lay: (u, v, out) => slab(flip(u), lift(v), flip(from(front, out))) },
    right: { long: 2 * front, lay: (u, v, out) => slab(from(half, out), lift(v), flip(u)) },
    left: { long: 2 * front, lay: (u, v, out) => slab(flip(from(half, out)), lift(v), u) },
  };
}

// The pieces of a wall of `long` metres between its openings, both told from its middle.
function between(long, openings) {
  const pieces = [];
  let at = -long / 2;
  for (const [from, to] of [...openings].sort((a, b) => a[0] - b[0])) {
    if (from > at + 0.01) pieces.push([at, from]);
    at = to;
  }
  if (long / 2 > at + 0.01) pieces.push([at, long / 2]);
  return pieces;
}

// Dark glass set back in its frame, with a post about every `every` metres.
function layWindow(faces, lay, [u0, u1], [v0, v1], { glass, frame, every = 1.1 }) {
  const count = Math.max(1, Math.round((u1 - u0) / every)),
    bar = 0.035;
  faces.use(SURFACE.paint, C(glass), 0.08, GLOSS);
  lay([u0, u1], [v0, v1], [-0.12, -0.07]);
  faces.use(SURFACE.paint, C(frame), 0.3, GLOSS);
  for (let i = 0; i <= count; i++) {
    const u = u0 + ((u1 - u0) * i) / count;
    lay([Math.max(u0, u - bar), Math.min(u1, u + bar)], [v0, v1], [-0.07, 0.012]);
  }
  for (const v of [v0, v1 - 2 * bar]) lay([u0, u1], [v, v + 2 * bar], [-0.07, 0.015]);
}

function layShield(faces, { u, v, high, out, colours: [field, band] }) {
  const layer = (colour, grow, over, rows) => {
    faces.use(SURFACE.paint, C(colour), 0.25, GLOSS);
    for (let i = 0; i + 1 < rows.length; i++) {
      const [[a, low], [b, top]] = [rows[i], rows[i + 1]],
        up = share => v + (0.5 + (share - 0.5) * grow) * high,
        at = (across, share) => [u + across * grow * high, up(share), out + over];
      faces.face([at(-a, low), at(a, low), at(-b, top), at(b, top)]);
    }
  };
  layer(field, 1, 0, SHIELD);
  layer(0xf1efea, 0.84, 0.004, SHIELD);
  layer(band, 0.84, 0.008, [[0.43, 0.46], [0.42, 0.72]]); // prettier-ignore
}

// The box over the front with the name, and how it goes on round the corners.
function layBoard(faces, { half, front, floor, low, top }, board) {
  const { text = '', high = 0.9, out = 0.35, round = 0, colour = 0xf1efea, ink = 0x23408e, badge = null } = board,
    { badgeColours = [0x3d5fb0, 0xc23a34] } = board,
    [foot, head] = [floor + Math.max(low, top - high), floor + top],
    [size, edge] = [(head - foot) * 0.36, half + (round ? out : 0)];
  faces.use(SURFACE.paint, C(colour), 0.3);
  faces.slab([-edge, edge], [foot, head], [front - 0.1, front + out], SIDE.all);
  if (round) for (const end of [-1, 1]) faces.slab(end < 0 ? [-edge, -half] : [half, edge], [foot, head], [front - round, front], SIDE.all);
  if (!text) return;
  const sign = badge === 'shield' ? (head - foot) * 0.62 : 0,
    whole = textWidth(text) * size + sign * 1.2,
    scale = Math.min(1, (2 * edge * 0.9) / whole),
    middle = (foot + head) / 2,
    start = (-whole * scale) / 2;
  if (sign) layShield(faces, { u: start + sign * scale * 0.45, v: middle - (sign * scale) / 2, high: sign * scale, out: front + out + 0.012, colours: badgeColours }); // prettier-ignore
  faces.use(SURFACE.paint, C(ink), 0.2, GLOSS);
  layWriting(faces, text, { u: start + sign * scale * 1.2, v: middle - size * scale * 0.42, high: size * scale, out: front + out + 0.012, pen: 0.17 }); // prettier-ignore
}

const CLOSE = 0.5; // metres before a wall that nobody can stand on

// A run spans a whole edge except at the steps or where the wall is close behind.
function railRuns(walls, [before, right, behind, left], steps, run) {
  const edges = [['front', before, left, right], ['right', right, before, behind], ['back', behind, right, left], ['left', left, behind, before]]; // prettier-ignore
  for (const [side, away, low, more] of edges) {
    const { long, lay } = walls[side],
      end = long / 2 + more - 0.05,
      open = [
        ...(away < CLOSE ? [[-long / 2, long / 2]] : []),
        ...(steps?.side === side ? [[steps.at - steps.wide / 2, steps.at + steps.wide / 2]] : []),
      ];
    let from = -long / 2 - low + 0.05;
    for (const [a, b] of [...open.sort((one, two) => one[0] - two[0]), [end, end]]) {
      const to = Math.min(end, a);
      if (to - from > CLOSE) run(lay, from, to, away - 0.08);
      from = Math.max(from, b);
    }
  }
}

// Only the drawing needs individual bars. Collision uses one box for each uninterrupted run.
function railing(faces, { colour = 0xe9e8e4, high = 1, gap = 0.13, thick = 0.009 }) {
  return (lay, from, to, line) => {
    faces.use(SURFACE.paint, C(colour), 0.2, GLOSS);
    const bar = (u, half, top) => lay([u - half, u + half], [0, top], [line - half, line + half]),
      count = Math.round((to - from) / gap);
    for (let i = 1; i < count; i++) bar(from + ((to - from) * i) / count, thick, high - 0.02);
    for (const u of [from + 0.025, to - 0.025]) bar(u, 0.025, high + 0.03);
    for (const up of [0.1, high - 0.04]) lay([from, to], [up, up + 0.04], [line - 0.018, line + 0.018]);
  };
}

const ROOF = 0.14,
  WIDTH = 5,
  DEPTH = 3.6,
  HEIGHT = 3,
  MARGIN = [0.3, 0.3, 0.3, 0.3]; // metres

function flight(half, front, { high, out: [before, right, behind, left] = MARGIN, steps }, slab) {
  const { side, at, wide, count = Math.max(1, Math.round(high / 0.16) - 1), tread = 0.32 } = steps,
    wall = wallsOf(slab, half, front, 0)[side],
    edge = { front: before, right, back: behind, left }[side];
  return {
    count,
    foot: () => {
      const end = edge + count * tread;
      return wall.lay([at, at], [0, 0], [end, end]);
    },
    place: (i, rise) => wall.lay([at - wide / 2, at + wide / 2], [-0.4, rise], [edge + i * tread, edge + (i + 1) * tread]),
  };
}

/**
 * @typedef {object} GuardRow A guard house placed in the world.
 * @property {number} x Easting, metres.
 * @property {number} y Height of the base, metres.
 * @property {number} z Southing, metres.
 * @property {number} ax East component of the unit direction along the front.
 * @property {number} az South component of that direction.
 * @property {number} [scale=1] Uniform scale.
 * @property {number} [wide=5] Width along the front, metres.
 * @property {number} [deep=3.6] Depth, metres.
 * @property {number} [high=3] Height to the eaves, metres.
 * @property {GuardPlatform} [platform] Landing under the house.
 */

/**
 * The centre of the lowest riser's outside edge. The flight starts at the drive here, even when the other end of the landing stands uphill.
 * @param {GuardRow} row A house with a platform and steps.
 * @returns {number[]} Easting and southing in metres.
 */
export function guardStairFoot(row) {
  const { x, z, ax, az, scale = 1, wide = WIDTH, deep = DEPTH, platform } = row,
    { foot } = flight(wide / 2, deep / 2, platform, ([u], _, [out]) => [x + (ax * u - az * out) * scale, z + (az * u + ax * out) * scale]);
  return foot();
}

// What it stands on, with its flight down: whole blocks one before the other, each a riser lower.
function platformBlocks(half, front, platform, slab, run) {
  const { high, out = MARGIN, steps, rail } = platform,
    [before, right, behind, left] = out;
  slab([-half - left, half + right], [-0.5, high], [-front - behind, front + before]);
  if (steps) {
    const { count, place } = flight(half, front, platform, slab);
    for (let i = 0; i < count; i++) place(i, (high * (count - i)) / (count + 1));
  }
  if (rail) railRuns(wallsOf(slab, half, front, high), out, steps, run);
}

/**
 * The walls, landing, individual treads and unbroken runs of railing as obstacles for addHouses.
 * @param {GuardRow} row The guardHouse returned by standFitting.
 * @returns {{points: number[][], y0: number, y1: number}[]} Bounds in world metres.
 */
export function guardHouseSolids(row) {
  const { x, y, z, ax, az, scale = 1, wide = WIDTH, deep = DEPTH, high = HEIGHT, platform } = row,
    half = wide / 2,
    front = deep / 2,
    floor = platform?.high ?? 0,
    solids = [],
    block = ([left, right], [low, top], [back, face]) => {
      const u = ((left + right) * scale) / 2,
        out = ((back + face) * scale) / 2;
      solids.push({
        points: rectangleCorners(
          x + ax * u - az * out,
          z + az * u + ax * out,
          (right - left) * scale,
          (face - back) * scale,
          Math.atan2(-az, ax),
        ),
        y0: y + low * scale,
        y1: y + top * scale,
      });
    };
  block([-half, half], [platform ? floor : -0.4, floor + high + ROOF], [-front, front]);
  if (platform)
    platformBlocks(half, front, platform, block, (lay, from, to, line) =>
      lay([from, to], [0, (platform.rail.high ?? 1) + 0.03], [line - 0.025, line + 0.025]),
    );
  return solids;
}

// Each head has a short mounting foot, a pale weather hood and a dark inset lens.
function cameraPair(faces, [wide, deep, high], { side = 1, apart = deep * 0.5, reach = 0.21, colour = 0xe4e6e5, lens = 0x192028 }) {
  const axis = [side, 0, 0];
  for (const out of [-apart / 2, apart / 2]) {
    const foot = [(side * wide) / 2, high - 0.1, out];
    faces.use(SURFACE.metal, C(colour), 0.25, GLOSS);
    layRound(faces, foot, axis, [[0.058, 0], [0.058, 0.025], [0.024, 0.025], [0.024, reach * 0.36], [0.049, reach * 0.36], [0.049, reach], [0.041, reach + 0.008]], 10); // prettier-ignore
    faces.use(SURFACE.metal, C(lens), 0.04, GLOSS);
    layRound(faces, foot, axis, [[0.041, reach + 0.008], [0.021, reach], [0, reach + 0.004]], 10); // prettier-ignore
  }
}

/** The guard house and its barriers' cabinets, by the `kind` that `buildFitting` knows them by; each is made in the frame it is placed in and looks out of it. */
export const GUARD_HOUSE = Object.freeze({
  /**
   * The house: `wide` along its front and `deep`, `high` to the roof over its front, which falls by `fall` metres to the back. `windows` and `doors` lie by side (`front`, `right`, `back`, `left`) as stretches
   * `[from, to]`, shares of that side from left to right for whoever looks at it; the windows reach from `sill` to `head`. Its walls are of `stuff` (a name of `SURFACE`) in `colour`, with `bands` round it as heights `[from, to]` in
   * `bandColour`. `eave` is how far the roof stands out. `board` is a {@link NameBoard}, `platform` a {@link GuardPlatform}.
   */
  guardHouse(faces, form) {
    const { wide = WIDTH, deep = DEPTH, high = HEIGHT, fall = 0, eave = 0.12, stuff = 'render', colour = 0xe9e7e1, wear = 0.4 } = form,
      { windows = {}, doors = {}, sill = 1.05, head = 2.15, glass = 0x232c31, frame = 0x2a2a2a } = form,
      { bands = [], bandColour = 0x6a4a3c, roof = 0x5d3b34, board = null, platform = null } = form,
      [half, front, floor] = [wide / 2, deep / 2, platform?.high ?? 0],
      top = high - fall,
      cover = SURFACE[stuff];
    const slab = (u, v, out) => faces.slab(u, v, out, SIDE.all);
    if (platform) {
      faces.use(SURFACE.concrete, C(platform.colour ?? 0xa9a59b), 0.55);
      platformBlocks(half, front, platform, slab, platform.rail && railing(faces, platform.rail));
    }
    // the core inside the walls, seen through nothing but the reveals of its windows
    faces.use(cover, C(colour), wear);
    faces.slab([-half + 0.12, half - 0.12], [floor - (platform ? 0 : 0.4), floor + top], [-front + 0.12, front - 0.12], SIDE.all);
    for (const [side, { long, lay }] of Object.entries(wallsOf(slab, half, front, floor))) {
      const open = rows => (rows ?? []).map(([a, b]) => [(a - 0.5) * long, (b - 0.5) * long]),
        [panes, ways] = [open(windows[side]), open(doors[side])],
        foot = platform ? 0 : -0.4,
        // the front and the back go to the corners, the sides stand between them
        inner = side === 'left' || side === 'right' ? long - 0.24 : long,
        block = (from, to, over) => {
          if (to - from > 0.01) for (const piece of between(inner, over)) lay(piece, [from, to], [-0.12, 0]);
        };
      faces.use(cover, C(colour), wear);
      block(foot, sill, ways);
      block(sill, head, [...panes, ...ways]);
      block(head, top, []);
      faces.use(cover, C(bandColour), wear);
      for (const [from, to] of bands) {
        const holes = [...(from < head && to > sill ? panes : []), ...(from < head ? ways : [])];
        for (const piece of between(long, holes)) lay(piece, [from, to], [0, 0.006]);
      }
      for (const pane of panes) layWindow(faces, lay, pane, [sill, head], { glass, frame });
      for (const way of ways) layWindow(faces, lay, way, [0.02, head], { glass, frame, every: 2 });
    }
    layRoof(faces, { half, front, floor, top, high, eave }, { cover, colour, wear, roof });
    if (board) layBoard(faces, { half, front, floor, low: head, top: high }, board);
  },
  /**
   * The cabinet a barrier turns in: `size` its breadth, depth and height, metres, on a dark foot; with `beacon` a lamp of that colour on it, with `open` its inner side is a dark hollow.
   * Set `cameras` to an object for a pair of heads. Its `side` is 1 for right or -1 for left, `apart` the spacing and `reach` the projection in metres. `colour` paints the hood, `lens` the glass.
   */
  barrierCabinet(faces, { size: [wide, deep, high] = [0.34, 0.8, 1.15], colour = 0xa8322b, beacon = null, open = false, cameras = null }) {
    faces.use(SURFACE.metal, C(0x35383a), 0.5);
    faces.slab([-wide / 2 - 0.03, wide / 2 + 0.03], [-0.2, 0.04], [-deep / 2 - 0.03, deep / 2 + 0.03], SIDE.all);
    faces.use(SURFACE.paint, C(colour), 0.45, GLOSS);
    faces.slab([-wide / 2, wide / 2], [0.04, high], [-deep / 2, deep / 2], SIDE.all);
    faces.slab([-wide / 2 - 0.015, wide / 2 + 0.015], [high, high + 0.03], [-deep / 2 - 0.015, deep / 2 + 0.015], SIDE.all);
    if (open) {
      faces.use(SURFACE.metal, C(0x17191a), 0.6);
      faces.panel(-wide / 2 + 0.05, 0.14, wide / 2 - 0.05, high - 0.1, deep / 2 + 0.004);
    }
    if (beacon !== null) {
      faces.use(SURFACE.metal, C(0x35383a), 0.4);
      faces.turned([0, high + 0.03, 0], [[0.075, 0], [0.075, 0.03], [0, 0.03]]); // prettier-ignore
      faces.use(SURFACE.paint, C(beacon), 0.1, GLOSS);
      faces.turned([0, high + 0.06, 0], [[0.066, 0], [0.06, 0.13], [0.03, 0.16], [0, 0.165]]); // prettier-ignore
    }
    if (cameras) cameraPair(faces, [wide, deep, high], cameras);
  },
});

// A flat plate that falls to the back, and the wedges of wall under it.
function layRoof(faces, { half, front, floor, top, high, eave }, { cover, colour, wear, roof }) {
  const [low, over] = [floor + top, floor + high],
    rise = out => low + ((over - low) * (out + front)) / (2 * front),
    [side, near, far] = [half + eave, front + eave, -front - eave],
    thick = ROOF;
  if (over > low) {
    faces.use(cover, C(colour), wear);
    faces.face([[-half, low, front], [half, low, front], [-half, over, front], [half, over, front]]); // prettier-ignore
    faces.face([[half, low, front], [half, low, -front], [half, over, front], [half, low + 0.001, -front]]); // prettier-ignore
    faces.face([[-half, low, -front], [-half, low, front], [-half, low + 0.001, -front], [-half, over, front]]); // prettier-ignore
  }
  faces.use(SURFACE.metal, C(roof), 0.4);
  const at = (u, out, up) => [u, rise(out) + up, out];
  faces.face([at(-side, near, thick), at(side, near, thick), at(-side, far, thick), at(side, far, thick)]);
  faces.face([at(-side, far, 0), at(side, far, 0), at(-side, near, 0), at(side, near, 0)]);
  faces.face([at(-side, near, 0), at(side, near, 0), at(-side, near, thick), at(side, near, thick)]);
  faces.face([at(side, far, 0), at(-side, far, 0), at(side, far, thick), at(-side, far, thick)]);
  faces.face([at(side, near, 0), at(side, far, 0), at(side, near, thick), at(side, far, thick)]);
  faces.face([at(-side, far, 0), at(-side, near, 0), at(-side, far, thick), at(-side, near, thick)]);
}
