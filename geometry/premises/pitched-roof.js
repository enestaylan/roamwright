/**
 * The roof of a building that slopes in from every side of its outline, with its edge, what is seen from under it, the capping tiles along its hips and its ridge, and its chimneys. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildChimneys, pitchRoof } from 'roamwright/geometry/premises/pitched-roof.js';
 *
 * const faces = new CityFaces(),
 *   roof = { kind: 'pitched', slope: 0.5, eave: 0.6, surface: 'pantiles', colour: 0xa9573c, chimneys: 2 },
 *   outline = [[0, 0], [0, 9], [16, 9], [16, 0]];
 * pitchRoof(faces, outline, { top: 6, roof, within: outline });
 * buildChimneys(faces, { top: 6, roof, pieces: [outline] });
 * ```
 *
 * @level part
 * @need a hipped roof of tiles over any convex outline, or one with gables where they are told, with caps on its hips and chimneys
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { HOUSE_FITTINGS } from '../towns/house-fittings.js';
import { convexParts, cutBy } from '../../math/plane/polygon-cut.js';
import { insetPolygon, insidePolygon, polygonArea } from '../../math/plane/polygon.js';
import { lay } from './level-faces.js';

/** Metres its edge is high. */
export const EDGE = 0.16;

const ALONG = [0.08, 0.3, 0.5, 0.7, 0.92], // where an edge is looked at
  FELT = 0x77736b,
  SHORT = 0.01, // metres a gutter ends before a wall
  GUTTER = 0.14, // metres it is wide and deep
  ZINC = 0x8f959a,
  CAP = 0.075, // metres, half the breadth of a capping tile
  STACK = Object.freeze({ wide: 0.62, deep: 0.5, high: 0.85, surface: 'render', colour: 0xd9d2c0, cap: 0xa9a49a, pots: 0xa35a40 }), // of a chimney, over the roof beside it
  use = (faces, { surface = 'felt', colour = FELT, wear = 0.4, seed = 9 }) => faces.use(SURFACE[surface], C(colour), wear, seed);

// What of a convex piece lies where a linear measure of the place is under nought.
function under(points, measure) {
  const kept = [];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length],
      [a, b] = [measure(...point), measure(...next)];
    if (a <= 0) kept.push(point);
    if (a * b < 0) kept.push([point[0] + ((next[0] - point[0]) * a) / (a - b), point[1] + ((next[1] - point[1]) * a) / (a - b)]);
  });
  return kept.length > 2 ? kept : null;
}

// The stretches of a line that lie out of an outline, each `[from, to]` metres along it. `out`: how far to its right it is looked at.
function outOf(within, from, to, out) {
  const { frame, length } = wallFrame(from, to, 0),
    placed = ([x, z]) => [(x - from[0]) * frame.ax + (z - from[1]) * frame.az, (x - from[0]) * frame.nx + (z - from[1]) * frame.nz - out],
    cuts = [0, length];
  within.forEach((point, i) => {
    const [[u0, v0], [u1, v1]] = [placed(point), placed(within[(i + 1) % within.length])];
    if (v0 * v1 < 0) cuts.push(Math.min(length, Math.max(0, u0 + ((u1 - u0) * v0) / (v0 - v1))));
  });
  cuts.sort((a, b) => a - b);
  return cuts.slice(1).flatMap((end, i) => {
    const start = cuts[i],
      u = (start + end) / 2,
      isIn = insidePolygon(within, from[0] + frame.ax * u + frame.nx * out, from[1] + frame.az * u + frame.nz * out);
    return end - start > 0.05 && !isIn ? [[start, end]] : [];
  });
}

// Those that lie out of several.
const outOfAll = (rings, from, to, out) =>
  rings.slice(1).reduce(
    (kept, ring) => {
      const free = outOf(ring, from, to, out);
      return kept.flatMap(([a, b]) => free.map(([c, d]) => [Math.max(a, c), Math.min(b, d)]).filter(([u0, u1]) => u1 - u0 > 0.05));
    },
    outOf(rings[0], from, to, out),
  );

// What of a piece is left out of the houses beside it.
const clearOf = (piece, beside) =>
  beside.flatMap(convexParts).reduce((pieces, by) => pieces.flatMap(each => cutBy(each, by).outside), [piece]);

const middleOf = points => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);

// What of a convex piece of roof lies over the house, and of the rest what may stand out over its walls.
function behind(piece, within, isCovered) {
  const kept = [];
  let rest = [piece];
  for (const part of convexParts(within))
    rest = rest.flatMap(each => {
      const { inside, outside } = cutBy(each, part);
      if (inside) kept.push(inside);
      return outside;
    });
  return [...kept, ...rest.filter(each => isCovered(...middleOf(each)))];
}

// The same of a line on the roof.
function shownOf([from, to], within, isCovered) {
  const at = share => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share],
    long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    away = outOf(within, from, to, 0).filter(([u0, u1]) => !isCovered(...at((u0 + u1) / 2 / long)));
  let begins = 0;
  return [...away, [long, long]].flatMap(([u0, u1]) => {
    const kept = u0 - begins > 0.2 ? [[at(begins / long), at(u0 / long)]] : [];
    begins = u1;
    return kept;
  });
}

const ON_GABLE = 0.3; // metres from an edge a told place still means it

/**
 * Which sides of a part of a pitched roof slope: all, but those that are gables.
 *
 * @param {number[][]} outline Of the part. @param {{ gables?: number[][] }} roof `gables`, places `[x, z]` on the edges at which the wall goes up to the ridge.
 * @returns {boolean[]} One for each edge, from its corner on to the next.
 */
export const slopingSides = (outline, { gables = [] }) =>
  outline.map(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length],
      long = Math.hypot(bx - ax, bz - az);
    return !gables.some(([x, z]) => {
      const along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long,
        off = ((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long;
      return along > 0 && along < long && Math.abs(off) < ON_GABLE;
    });
  });

/**
 * Whether a wall goes up before a pitched roof as a parapet: its `crown` is one and says `overRoof`.
 *
 * @param {object} front Of a building read by `readBuilding`.
 * @param {object} front.words What the plan says of it, its `crown` among them.
 * @returns {boolean} False for an eave, for no crown, and for a parapet that does not say so.
 */
export const standsOverRoof = ({ words }) => words.crown?.overRoof === true && (words.crown.kind ?? 'parapet') === 'parapet';

/**
 * Where a roof may stand out over the walls of a house, as `pitchRoof` asks it: not over those that go up before it as parapets.
 *
 * @param {object[]} fronts Those of the storey under it.
 * @returns {((x: number, z: number) => boolean) | null} Null where no wall does.
 */
export function roofBehind(fronts) {
  if (!fronts.some(standsOverRoof)) return null;
  const off = ({ from, to }, x, z) => {
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]],
      share = Math.min(1, Math.max(0, ((x - from[0]) * dx + (z - from[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - from[0] - dx * share, z - from[1] - dz * share);
  };
  return (x, z) => !standsOverRoof(fronts.reduce((best, front) => (off(front, x, z) < off(best, x, z) ? front : best)));
}

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {number[][]} outline Convex, counter-clockwise from above.
 * @param {{ top: number, roof: object, within: number[][] }} o `top`, the height of the walls; `roof` as a plan has it; `within`, the outline of the storey under it: no eave where the roof meets
 *   another of the same house, and none at a gable, where the roof ends with the wall that goes up to it (`slopingSides`; `roof.gable`, the `surface`, `colour` and `wear` of that wall); `beside`, the outlines of higher houses that stand against it (`higherThan`), at whose walls it ends with its edge and its gutter. Set `roof.soffit` to a separate finish (`surface`, `colour`, `wear`) for the edge and underside; `roof.gutter` hangs a channel under
 *   the eaves, of zinc unless it says `surface`, `colour`, `wear`. `isCovered(x, z)`: whether the roof may lie over a place out of `within`; where a wall goes up before the
 *   roof as a parapet it may not, and there it has neither eave nor gutter (`roofBehind`).
 */
export function pitchRoof(faces, outline, { top, roof, within, isCovered = null, beside = [] }) {
  const { slope, eave } = roof,
    isTiled = roof.surface === 'pantiles',
    steep = Math.hypot(1, slope),
    caps = [],
    isSloping = slopingSides(outline, roof),
    // no eave where it meets another roof of the same house, nor at a gable
    isEave = outline.map((from, i) => {
      if (!isSloping[i]) return false;
      const { frame, length } = wallFrame(from, outline[(i + 1) % outline.length], 0);
      // where a part of it does, the eave goes in under the other
      return ALONG.some(share => {
        const place = [from[0] + frame.ax * length * share + frame.nx * 0.1, from[1] + frame.az * length * share + frame.nz * 0.1];
        return ![within, ...beside].some(ring => insidePolygon(ring, ...place)) && (!isCovered || isCovered(...place));
      });
    }),
    out = insetPolygon(outline, isEave.map(is => (is ? -eave : 0))), // prettier-ignore
    low = top - slope * eave,
    offs = outline.map(([x, z], i) => {
      const [nextX, nextZ] = outline[(i + 1) % outline.length],
        long = Math.hypot(nextX - x, nextZ - z);
      return (px, pz) => ((nextZ - z) * (px - x) - (nextX - x) * (pz - z)) / long;
    });
  const depthAt = (x, z) => Math.min(...offs.filter((_, i) => isSloping[i]).map(off => off(x, z))), // from the nearest edge it slopes from
    covered = piece => (isCovered ? behind(piece, within, isCovered) : [piece]).flatMap(part => clearOf(part, beside)),
    // of a line on the roof what no higher house stands over
    freeOf = ends => {
      if (!beside.length) return [ends];
      const [from, to] = ends,
        long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
        at = u => [from[0] + ((to[0] - from[0]) * u) / long, from[1] + ((to[1] - from[1]) * u) / long];
      return outOfAll(beside, from, to, 0).map(([u0, u1]) => [at(u0), at(u1)]);
    },
    stretches = (from, to, off) => {
      const { frame } = wallFrame(from, to, 0);
      return outOfAll([within, ...beside], from, to, off).filter(([u0, u1]) => {
        const u = (u0 + u1) / 2;
        return !isCovered || isCovered(from[0] + frame.ax * u, from[1] + frame.az * u);
      });
    };
  use(faces, roof);
  offs.forEach((off, i) => {
    if (!isSloping[i]) return;
    let piece = out;
    offs.forEach((other, k) => {
      if (k !== i && isSloping[k] && piece) piece = under(piece, (x, z) => off(x, z) - other(x, z));
    });
    if (!piece) return;
    const [ax, az] = outline[i],
      [bx, bz] = outline[(i + 1) % outline.length],
      long = Math.hypot(bx - ax, bz - az),
      along = (x, z) => [((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long, off(x, z) * steep];
    for (const part of covered(piece)) lay(faces, part, (x, z) => top + slope * off(x, z), 1, isTiled ? along : undefined);
    if (isTiled) caps.push(...hips(piece, off).flatMap(ends => (isCovered ? shownOf(ends, within, isCovered) : [ends]).flatMap(freeOf)));
  });
  if (caps.length) capHips(faces, caps, { roof, heightAt: (x, z) => top + slope * depthAt(x, z) });
  if (isSloping.includes(false)) wallGables(faces, outline, { top, roof, isSloping, offs, out, low, within });
  // The fascia and underside may be boarded or rendered even where the slopes are tiled.
  if (roof.soffit) use(faces, roof.soffit);
  out.forEach((from, i) => {
    if (!isEave[i]) return;
    const to = out[(i + 1) % out.length];
    faces.place(wallFrame(from, to, 0).frame, OPEN_SKY);
    for (const [u0, u1] of stretches(from, to, 0.01)) faces.panel(u0, low - EDGE, u1, low);
  });
  // an eave ends in the line of a parapet round the corner from it, closed there
  if (isCovered)
    out.forEach((from, i) => {
      if (isEave[i] || !isSloping[i]) return;
      const to = out[(i + 1) % out.length],
        { frame } = wallFrame(from, to, 0),
        placeAt = (u, inward = 0) => [from[0] + frame.ax * u - frame.nx * inward, from[1] + frame.az * u - frame.nz * inward],
        heightAt = u => top + slope * depthAt(...placeAt(u));
      faces.place(frame, OPEN_SKY);
      for (const [u0, u1] of outOfAll([within, ...beside], from, to, -0.01))
        if (isCovered(...placeAt((u0 + u1) / 2, 0.05)))
          faces.face([[u0, low - EDGE, 0], [u1, low - EDGE, 0], [u0, heightAt(u0), 0], [u1, heightAt(u1), 0]]); // prettier-ignore
    });
  if (roof.gutter) hangGutter(faces, out, { stretches, isEave, low, told: roof.gutter });
  if (roof.gutter) use(faces, roof.soffit ?? { ...roof, surface: isTiled ? 'render' : roof.surface });
  // also where the house steps back under it
  const seen = convexParts(within).reduce((pieces, part) => pieces.flatMap(piece => cutBy(piece, part).outside), [out]);
  for (const piece of seen.flatMap(each => clearOf(each, beside)))
    if (!isCovered || isCovered(...middleOf(piece))) lay(faces, piece, () => low - EDGE, -1);
}

// The wall that goes up at a gable, and the end of the eaves beside it.
function wallGables(faces, outline, { top, roof, isSloping, offs, out, low, within }) {
  const { slope, gable = {} } = roof,
    { surface = 'render', colour = 0xe4ddcf, wear = 0.4 } = gable;
  isSloping.forEach((slopes, i) => {
    if (slopes) return;
    const [from, to] = [out[i], out[(i + 1) % out.length]],
      { frame, length } = wallFrame(from, to, 0),
      // how far each slope has come at the two ends of the edge
      ends = offs.filter((_, k) => isSloping[k]).map(off => [off(...from), off(...to)]),
      heightAt = u => top + slope * Math.min(...ends.map(([a, b]) => a + ((b - a) * u) / length)),
      turns = ends.flatMap(([a0, a1], k) =>
        ends.slice(k + 1).flatMap(([b0, b1]) => {
          const u = (length * (b0 - a0)) / (a1 - a0 - b1 + b0);
          return u > 0 && u < length ? [u] : [];
        }),
      ),
      over = outline.flatMap(([x, z]) => {
        const u = (x - from[0]) * frame.ax + (z - from[1]) * frame.az;
        return u > 0.01 && u < length - 0.01 ? [u] : [];
      }),
      marks = [0, ...turns, ...over, length].sort((a, b) => a - b);
    use(faces, { surface, colour, wear });
    faces.place(frame, OPEN_SKY);
    marks.slice(1).forEach((end, k) => {
      const begin = marks[k],
        middle = (begin + end) / 2,
        isEnd = !insidePolygon(within, from[0] + frame.ax * middle - frame.nx * 0.05, from[1] + frame.az * middle - frame.nz * 0.05),
        foot = isEnd ? low - EDGE : top;
      if (end - begin < 0.01) return;
      const [first, last] = [
        [begin, heightAt(begin), 0],
        [end, heightAt(end), 0],
      ];
      // where it begins at a point, the first three corners must still make a face
      faces.face([[begin, foot, 0], [end, foot, 0], first[1] - foot < 0.01 ? last : first, last]); // prettier-ignore
    });
  });
}

// A channel under each eave, closed at its ends.
function hangGutter(faces, out, { stretches, isEave, low, told }) {
  use(faces, { surface: 'metal', colour: ZINC, wear: 0.35, ...told });
  out.forEach((from, i) => {
    if (!isEave[i]) return;
    const to = out[(i + 1) % out.length],
      { frame, length } = wallFrame(from, to, 0);
    faces.place(frame, OPEN_SKY);
    for (const [u0, u1] of stretches(from, to, GUTTER / 2)) {
      // round the corner of the roof; and short of a wall it comes to, not in its plane
      const begins = u0 > 0 || !isEave.at(i - 1) ? u0 + SHORT : -GUTTER,
        ends = u1 < length || !isEave[(i + 1) % out.length] ? u1 - SHORT : length + GUTTER;
      faces.slab([begins, ends], [low - GUTTER, low - GUTTER + 0.015], [0, GUTTER], SIDE.bottom + SIDE.top);
      faces.slab([begins, ends], [low - GUTTER, low - 0.015], [GUTTER - 0.012, GUTTER], SIDE.all);
      for (const u of [begins, ends - 0.012]) faces.slab([u, u + 0.012], [low - GUTTER, low - 0.015], [0, GUTTER], SIDE.all);
    }
  });
}

// The edges of a slope at which it meets another: all but its eave.
const hips = (piece, off) =>
  piece
    .map((from, i) => [from, piece[(i + 1) % piece.length]])
    .filter(([[ax, az], [bx, bz]]) => Math.abs(off(ax, az) - off(bx, bz)) > 0.05 || off((ax + bx) / 2, (az + bz) / 2) > 0.3);

// Round tiles over them, each once.
function capHips(faces, caps, { roof, heightAt }) {
  const done = new Set();
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  use(faces, { ...roof, surface: 'render', wear: 0.55 });
  for (const ends of caps) {
    const key = ends.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).sort().join(); // prettier-ignore
    if (done.has(key) || Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]) < 0.2) continue;
    done.add(key);
    const [from, to] = ends.map(([x, z]) => [x, heightAt(x, z) + 0.012, z]);
    faces.bar(from, to, CAP);
  }
}

/**
 * Chimneys on such a roof, each with its cap and two pots.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {{ top: number, roof: object, pieces: number[][][] }} o `roof.chimneys`: how many, along the ridge of its broadest wing, or where they stand, `[[x, z], ...]`; `roof.stack`: how one is, `wide`, `deep`, `high` over the roof, `surface`, `colour`, and the colours of its `cap` and `pots`, null for none, and an `aerial` beside it (`roofAerial` of house-fittings.js), its words; `pieces`, the convex outlines the roof is laid over.
 */
export function buildChimneys(faces, { top, roof, pieces }) {
  const { chimneys, slope } = roof,
    { wide, deep, high, surface, colour, cap, pots, aerial } = { ...STACK, ...roof.stack },
    // the height of the roof over a point, metres: of the highest where two wings lie over one another
    over = (x, z) =>
      pieces
        .filter(points => insidePolygon(points, x, z))
        .reduce((highest, piece) => {
          const isSloping = slopingSides(piece, roof),
            near = piece.flatMap(([ax, az], i) => {
              const [bx, bz] = piece[(i + 1) % piece.length];
              if (!isSloping[i]) return [];
              return Math.abs((bz - az) * (x - ax) - (bx - ax) * (z - az)) / Math.hypot(bx - ax, bz - az);
            });
          return Math.max(highest, top + slope * Math.min(...near));
        }, top),
    broadest = pieces.reduce((best, piece) => (polygonArea(piece) > polygonArea(best) ? piece : best)),
    places = Array.isArray(chimneys) ? chimneys : alongRidge(broadest, chimneys);
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (const [x, z] of places) {
    const head = over(x, z) + high,
      box = (half, side, v0, v1) => faces.slab([x - half, x + half], [v0, v1], [z - side, z + side], SIDE.all);
    use(faces, { surface, colour, wear: 0.6 });
    box(wide / 2, deep / 2, top, head);
    use(faces, { surface: 'concrete', colour: cap, wear: 0.6 });
    box(wide / 2 + 0.06, deep / 2 + 0.06, head, head + 0.08);
    if (pots !== null) {
      use(faces, { surface: 'render', colour: pots, wear: 0.6 });
      for (const s of [-1, 1]) faces.drum([x + (s * wide) / 4, head + 0.08, z], 0.26, [0.09, 0.075]);
    }
    if (!aerial) continue;
    // on its shady side, held by it
    const { frame } = faces,
      off = wide / 2 + 0.25;
    faces.place({ ...frame, x: x + off, y: over(x + off, z), z }, OPEN_SKY);
    HOUSE_FITTINGS.roofAerial(faces, aerial);
    faces.place(frame, OPEN_SKY);
  }
}

// So many places side by side along the longest side of a house, a little off its middle line.
function alongRidge(outline, many) {
  let long = 0,
    [ax, az] = [1, 0];
  outline.forEach(([bx, bz], i) => {
    const [px, pz] = outline.at(i - 1),
      length = Math.hypot(bx - px, bz - pz);
    if (length > long) [long, ax, az] = [length, (bx - px) / length, (bz - pz) / length];
  });
  const size = outline.length,
    [mx, mz] = outline.reduce(([x, z], [px, pz]) => [x + px / size, z + pz / size], [0, 0]);
  return Array.from({ length: many }, (_, i) => {
    const u = ((i + 0.5) / many - 0.5) * long * 0.72,
      off = (i % 2 ? -1 : 1) * 0.9;
    return [mx + ax * u - az * off, mz + az * u + ax * off];
  }).filter(([x, z]) => insidePolygon(outline, x, z));
}
