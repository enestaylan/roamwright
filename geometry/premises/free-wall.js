/**
 * A wall of today that stands free beside a house: the screen before a front, the wall round a garden, a yard or a school, with its openings, a deep frame round a
 * gate and a coping. Told in `around` as `walls`. The old lime-rendered one is `gardenBoundary`, a city's is `geometry/towns/town-wall.js`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layFreeWall } from 'roamwright/geometry/premises/free-wall.js';
 *
 * const faces = new CityFaces(),
 *   gate = { at: [0, 0], wide: 4, to: 3.6, frame: { broad: 0.6, deep: 2 } };
 * layFreeWall({ line: [[-12, 0], [12, 0]], high: 4.6, surface: 'travertine', openings: [gate, { every: 2.6, wide: 0.5, from: 1, to: 3.4 }] }).build(faces); // a screen
 * layFreeWall({ line: [[0, 6], [0, 18], [16, 18], [16, 6]], high: 1.9, surface: 'brick', colour: 0x9a5a40 }).build(faces); // round a garden
 * layFreeWall({ line: [[20, 0], [28, 0], [28, 8], [20, 8]], closed: true, high: 0.5, thick: 0.45, cap: { high: 0.06, colour: 0x8a5f3a, surface: 'wood' } }).build(faces); // to sit on
 * ```
 *
 * @level part
 * @need a garden wall, a screen wall before a front or a gate in a wall beside a house of today
 * @module
 */
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildBlock } from './level-faces.js';

const LOOK = Object.freeze({ surface: 'concrete', colour: 0xb3aea2, wear: 0.35 }),
  CAP = Object.freeze({ high: 0.07, out: 0.04 }),
  FRAME = Object.freeze({ broad: 0.4, deep: 1 }),
  SLIM = 0.5, // metres under which nobody passes an opening: it stops one as the wall does
  KEEP = 0.35, // metres of wall an opening of a row leaves at each end and beside another
  OPENING = ['at', 'every', 'wide', 'from', 'to', 'frame', 'splay'];

const use = (faces, { surface = LOOK.surface, colour = LOOK.colour, wear = LOOK.wear }) => faces.use(SURFACE[surface], C(colour), wear, 23);

// The legs of a line: where each begins, which way it goes, how long it is, and how far its two sides go on or stop short at a corner for each metre out.
function legsOf(line, closed) {
  const count = closed ? line.length : line.length - 1,
    legs = Array.from({ length: count }, (_, i) => {
      const [from, to] = [line[i], line[(i + 1) % line.length]],
        long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      return { from, long, way: [(to[0] - from[0]) / long, (to[1] - from[1]) / long] };
    }),
    mitre = ({ way: [ax, az] }, { way: [bx, bz] }) => (ax * bz - az * bx) / (1 + ax * bx + az * bz || 1e-6);
  return legs.map((leg, i) => ({
    ...leg,
    starts: closed || i ? mitre(legs[(i + count - 1) % count], leg) : 0,
    ends: closed || i < count - 1 ? mitre(leg, legs[(i + 1) % count]) : 0,
  }));
}

// What is open in one leg: `[u0, u1]` along it, `from` and `to` up.
function openIn(openings, legs, leg, high) {
  const { from, long, way } = leg,
    along = ([x, z]) => (x - from[0]) * way[0] + (z - from[1]) * way[1],
    off = (one, point) => {
      const u = Math.min(one.long, Math.max(0, (point[0] - one.from[0]) * one.way[0] + (point[1] - one.from[1]) * one.way[1]));
      return Math.hypot(point[0] - one.from[0] - one.way[0] * u, point[1] - one.from[1] - one.way[1] * u);
    },
    span = (opening, u) => ({ from: 0, to: high, ...opening, u0: u - opening.wide / 2, u1: u + opening.wide / 2 }),
    single = openings
      .filter(({ at }) => at && legs.reduce((best, one) => (off(one, at) < off(best, at) - 1e-9 ? one : best)) === leg)
      .map(opening => span(opening, along(opening.at))),
    broad = ({ u0, u1, frame, splay = 0 }) => [u0 - (frame?.broad ?? splay) - KEEP, u1 + (frame?.broad ?? splay) + KEEP],
    rows = openings
      .filter(({ every }) => every)
      .flatMap(opening => {
        const many = Math.floor((long - opening.wide - 2 * KEEP) / opening.every) + 1;
        return Array.from({ length: Math.max(0, many) }, (_, i) => span(opening, long / 2 + (i - (many - 1) / 2) * opening.every));
      })
      .filter(({ u0, u1 }) => single.every(one => u1 < broad(one)[0] || u0 > broad(one)[1]));
  return [...single, ...rows].sort((a, b) => a.u0 - b.u0);
}

/**
 * Lays one.
 *
 * @param {object} wall Metres, in the plan's frame.
 * @param {number[][]} wall.line `[[x, z], ...]` along its middle; a bent one has a point every metre or two. @param {boolean} [wall.closed=false] Whether it comes back to its first point.
 * @param {number} [wall.y=0] The floor it stands on. @param {number} [wall.sunk=0.6] How far it goes down under that.
 * @param {number} [wall.high=2.2] @param {number} [wall.thick=0.3]
 * @param {{ at?: number[], every?: number, wide: number, from?: number, to?: number, splay?: number, frame?: { broad?: number, deep?: number, high?: number, surface?: string, colour?: number, wear?: number } }[]} [wall.openings]
 *   Each at the place of the wall nearest to `at`, or in a row, one `every` so many metres, that leaves out those told by `at`; `from` its sill (0) `to` its head (the wall's top). A `frame` of `broad`
 *   sides stands round it, `deep` across the wall, up to `high` (its head and `broad`). Instead of a frame, `splay` opens both jambs and the head out by that many metres
 *   on the right of the line (+z for a wall along +x).
 * @param {{ high?: number, out?: number, surface?: string, colour?: number, wear?: number } | null} [wall.cap] Its coping; null for none.
 * @param {string} [wall.surface='concrete'] A name of `SURFACE`. @param {number} [wall.colour] sRGB. @param {number} [wall.wear=0.35]
 * @returns {{ solids: { points: number[][], y0: number, y1: number }[], build: (faces: import('../builder/city-surface.js').CityFaces) => void }}
 */
export function layFreeWall(wall) {
  const { line, closed = false, y = 0, sunk = 0.6, high = 2.2, thick = 0.3, openings = [], cap = {} } = wall;
  if (!(line?.length > 1)) throw new TypeError('A free wall needs a `line` of two points or more');
  for (const opening of openings) {
    const unknown = Object.keys(opening).find(word => !OPENING.includes(word));
    if (unknown) throw new TypeError(`An opening in a free wall has no "${unknown}". It has ${OPENING.join(', ')}.`);
    if (!opening.at === !opening.every || !opening.wide)
      throw new TypeError('An opening in a free wall is told by `at` or by `every`, and by how `wide` it is');
  }
  const blocks = [],
    lintels = [],
    coping = cap && { ...CAP, ...cap },
    legs = legsOf(line, closed);
  for (const leg of legs) {
    const { from, long, way, starts, ends } = leg,
      point = (u, out) => [from[0] + way[0] * u - way[1] * out, from[1] + way[1] * u + way[0] * out],
      // its stones run with the wall, the first row from its left edge
      reach = thick / 2 + (coping?.out ?? 0),
      alongAt = (x, z) => [(x - from[0]) * way[0] + (z - from[1]) * way[1], (z - from[1]) * way[0] - (x - from[0]) * way[1] + reach],
      // from `u0` to `u1`, `half` to each side, and at the ends of the leg as its corners go
      strip = (u0, u1, half, left = 0, right = 0) =>
        cleanOutline(
          [[u0, -half], [u0 - left, half], [u1 + right, half], [u1, -half]].map(([u, out]) => point(u + (u <= 0 ? out * starts : u >= long ? -out * ends : 0), out)), // prettier-ignore
        ),
      put = (points, y0, y1, stuff, isSolid = true) => y1 - y0 > 1e-3 && blocks.push({ points, y0, y1, stuff, isSolid, alongAt }),
      open = openIn(openings, legs, leg, high);
    let done = 0,
      flare = 0;
    for (const { u0, u1, from: sill, to: head, frame, splay = 0 } of open) {
      if (splay && (frame || splay < 0 || head + splay > high || u1 - u0 < SLIM))
        throw new RangeError('A splayed opening needs room over its head, a clear width and no frame');
      if (u0 - splay < done + flare - 1e-6 || u1 + splay > long + 1e-6) throw new RangeError(`An opening ${(u1 - u0).toFixed(2)} m wide has no room in a free wall at ${point((u0 + u1) / 2, 0).map(value => value.toFixed(1))}`); // prettier-ignore
      const isPassed = u1 - u0 >= SLIM;
      if (u0 - done > 1e-3) put(strip(done, u0, thick / 2, -flare, -splay), y - sunk, y + high, wall);
      const opening = strip(u0, u1, thick / 2, splay, splay);
      put(opening, y - sunk, y + sill, wall, isPassed);
      if (splay) {
        // The cheeks go to the top. Only the four faces between them show. Keep the lowest clearance for flight.
        put(opening, y + head, y + high, null);
        lintels.push({ frame: wallFrame(from, point(long, 0), y).frame, u0, u1, head, splay });
      } else put(opening, y + head, y + high, wall, isPassed);
      flare = splay;
      if (!isPassed) blocks.push({ points: strip(u0, u1, thick / 2), y0: y - sunk, y1: y + high, isSolid: true });
      if (frame) {
        const { broad, deep, high: top = head + broad, ...stuff } = { ...FRAME, ...frame },
          look = { surface: wall.surface, colour: wall.colour, wear: wall.wear, ...stuff },
          across = (a, b) => cleanOutline([[a, -deep / 2], [a, deep / 2], [b, deep / 2], [b, -deep / 2]].map(([u, out]) => point(u, out))), // prettier-ignore
          foot = sill > 0 ? y + sill : y - sunk;
        put(across(u0 - broad, u0), foot, y + top, look);
        put(across(u1, u1 + broad), foot, y + top, look);
        put(across(u0, u1), y + head, y + top, look);
        if (sill > 0) put(across(u0 - broad, u1 + broad), y + sill - Math.min(broad, sill), y + sill, look);
      }
      done = u1;
    }
    if (long - done > 1e-3) put(strip(done, long, thick / 2, -flare), y - sunk, y + high, wall);
    if (!coping) continue;
    // over all that reaches the top: not over a gate that is open to the sky, nor through a frame that stands higher
    const breaks = open.filter(({ to, frame }) => to >= high || (frame && (frame.high ?? to + (frame.broad ?? FRAME.broad)) > high)),
      look = { surface: wall.surface, colour: wall.colour, wear: wall.wear, ...coping };
    let at = 0;
    for (const { u0, u1, frame } of [...breaks, { u0: long, u1: long }]) {
      const broad = frame ? (frame.broad ?? FRAME.broad) : 0;
      if (u0 - broad - at > 1e-3) put(strip(at, u0 - broad, thick / 2 + coping.out), y + high, y + high + coping.high, look, false);
      at = u1 + broad;
    }
  }
  return {
    solids: blocks.filter(({ isSolid }) => isSolid).map(({ points, y0, y1 }) => ({ points, y0, y1 })),
    build(faces) {
      for (const { frame, u0, u1, head, splay } of lintels) {
        use(faces, wall);
        faces.place(frame, OPEN_SKY);
        const front = thick / 2,
          left = u0 - splay,
          right = u1 + splay,
          lip = head + splay;
        faces.panel(left, lip, right, high, front);
        faces.face([[u1, head, -front], [u0, head, -front], [u1, high, -front], [u0, high, -front]]); // prettier-ignore
        faces.face([[u0, head, -front], [u1, head, -front], [left, lip, front], [right, lip, front]]); // prettier-ignore
        faces.face([[left, high, front], [right, high, front], [u0, high, -front], [u1, high, -front]]); // prettier-ignore
      }
      for (const { points, y0, y1, stuff, alongAt } of blocks) {
        if (!stuff) continue;
        use(faces, stuff);
        buildBlock(faces, points, [y0, y1], { alongAt });
      }
    },
  };
}
