/**
 * The lines and outlines of map data, made fit to build on. Data drawn by many hands holds points twice, points that are no
 * number, outlines that cross themselves and a shore cut into pieces, each of which would tear a hole in what is built of it.
 *
 * Points are `[x, z]` in metres, X to the east and Z to the south. An outline is a ring of points without its first one repeated.
 *
 * @level place
 * @module
 */

import { polygonArea, stretchCrossing } from '../../math/plane/polygon.js';

/** Metres within which two points are one and the same. */
export const SAME_PLACE = 0.05;

const isPlace = point => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]);
const metresApart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * A line without the points that are no place and those that repeat the one before.
 * @param {[number, number][]} points - The line; it is not changed.
 * @param {boolean} [ring=false] - Whether it is an outline: a last point that repeats the first is then left out as well.
 * @returns {{ points: [number, number][], strays: number }} The line, and how many of its points were no place (`strays`:
 *   NaN, a missing number). Repeats are not counted: they do no harm to the shape.
 */
export function cleanLine(points, ring = false) {
  const kept = [];
  let strays = 0;
  for (const point of points ?? []) {
    if (!isPlace(point)) strays++;
    else if (!kept.length || metresApart(kept[kept.length - 1], point) > SAME_PLACE) kept.push([point[0], point[1]]);
  }
  while (ring && kept.length > 1 && metresApart(kept[0], kept[kept.length - 1]) <= SAME_PLACE) kept.pop();
  return { points: kept, strays };
}

// The first place an outline crosses itself: the two stretches of it, by the index of their first points, and where.
function selfCrossing(ring) {
  const count = ring.length,
    sides = ring.map((point, i) => {
      const next = ring[(i + 1) % count];
      return { i, west: Math.min(point[0], next[0]), east: Math.max(point[0], next[0]) };
    });
  sides.sort((a, b) => a.west - b.west);
  for (let s = 0; s < count; s++)
    for (let t = s + 1; t < count && sides[t].west <= sides[s].east; t++) {
      const i = Math.min(sides[s].i, sides[t].i),
        j = Math.max(sides[s].i, sides[t].i);
      if (j - i < 2 || (i === 0 && j === count - 1)) continue; // neighbours share a point
      const cross = stretchCrossing(ring[i], ring[i + 1], ring[j], ring[(j + 1) % count]);
      if (cross) return { i, j, at: cross.at };
    }
  return null;
}

/**
 * An outline that crosses itself, with the loops beyond each crossing cut off, the greater part kept each time.
 * @param {[number, number][]} ring - The outline, cleaned ({@link cleanLine}).
 * @returns {{ ring: [number, number][], lost: number, at: [number, number] | null }} The outline without crossings; `lost`, the
 *   ground cut off as a share of all of it (0 for a sound outline; near a half where it was a figure of eight and nobody can
 *   say which half was meant); and the place of the first crossing.
 */
export function uncrossRing(ring) {
  let kept = ring,
    cut = 0,
    at = null;
  for (let turn = 0; turn < 64 && kept.length > 3; turn++) {
    const cross = selfCrossing(kept);
    if (!cross) break;
    at ??= cross.at;
    const inner = cleanLine([cross.at, ...kept.slice(cross.i + 1, cross.j + 1)], true).points,
      outer = cleanLine([...kept.slice(0, cross.i + 1), cross.at, ...kept.slice(cross.j + 1)], true).points,
      innerArea = Math.abs(polygonArea(inner)),
      outerArea = Math.abs(polygonArea(outer));
    cut += Math.min(innerArea, outerArea);
    kept = innerArea > outerArea ? inner : outer;
  }
  const area = Math.abs(polygonArea(kept));
  return { ring: kept, lost: area + cut > 0 ? cut / (area + cut) : 0, at };
}

/**
 * Pieces of line joined where one ends and another begins, each keeping the way it was drawn.
 * @param {[number, number][][]} lines - The pieces.
 * @param {number} [reach=1] - Metres within which an end and a beginning are one place.
 * @returns {[number, number][][]} As few lines as the pieces make. A line that comes back to its own beginning ends on it.
 */
export function joinLines(lines, reach = 1) {
  const joined = lines.filter(line => line.length > 1).map(line => line.slice());
  for (let i = 0; i < joined.length; i++) {
    for (;;) {
      const end = joined[i][joined[i].length - 1];
      if (metresApart(end, joined[i][0]) <= reach) break; // closed
      const next = joined.findIndex((line, k) => k !== i && metresApart(line[0], end) <= reach);
      if (next < 0) break;
      joined[i] = joined[i].concat(joined[next].slice(1));
      joined.splice(next, 1);
      if (next < i) i--;
    }
  }
  return joined;
}

/**
 * The land behind a shore given as open lines, as closed outlines for the coast maker (`createCoast`). A map's shore runs from
 * one edge of the piece of map to another; each line is carried on past the edge and the land's side closed far outside.
 * @param {[number, number][][]} lines - The shore, the land on the left of each line as it runs (as open map data draws it), its
 *   pieces joined ({@link joinLines}). A line that ends where it began is an island.
 * @param {{ x0: number, z0: number, x1: number, z1: number }} area - The piece of map, metres. A line that ends inside it is carried
 *   to its edge straight away from the middle.
 * @param {number} [margin] - Metres past the area at which the land is closed: twice the area's longer side when omitted.
 * @returns {[number, number][][]} The outlines, the land inside each.
 */
export function closeShore(lines, area, margin) {
  const past = margin ?? 2 * Math.max(area.x1 - area.x0, area.z1 - area.z0),
    west = area.x0 - past,
    east = area.x1 + past,
    north = area.z0 - past,
    south = area.z1 + past,
    middleX = (area.x0 + area.x1) / 2,
    middleZ = (area.z0 + area.z1) / 2,
    wide = east - west,
    high = south - north;
  // Metres round the outer frame from its south-east corner, north first: the way round that has the frame's inside on its left.
  const corners = [
    [0, [east, south]],
    [high, [east, north]],
    [high + wide, [west, north]],
    [2 * high + wide, [west, south]],
  ];
  const whole = 2 * (high + wide);
  function carriedOut([x, z]) {
    const outX = x - middleX || 1e-6,
      outZ = z - middleZ || 1e-6,
      times = Math.min(((outX > 0 ? east : west) - middleX) / outX, ((outZ > 0 ? south : north) - middleZ) / outZ),
      place = [middleX + outX * times, middleZ + outZ * times];
    const [px, pz] = place,
      near = 1e-6 * whole;
    const along =
      Math.abs(px - east) < near
        ? south - pz
        : Math.abs(pz - north) < near
          ? high + east - px
          : Math.abs(px - west) < near
            ? high + wide + pz - north
            : 2 * high + wide + px - west;
    return { place, along };
  }
  const outlines = [],
    open = [];
  for (const line of lines) {
    if (line.length > 3 && metresApart(line[0], line[line.length - 1]) <= 1) outlines.push(line.slice(0, -1));
    else if (line.length > 1) open.push({ line, from: carriedOut(line[0]), to: carriedOut(line[line.length - 1]), used: false });
  }
  for (const first of open) {
    if (first.used) continue;
    const ring = [];
    let shore = first;
    do {
      shore.used = true;
      ring.push(shore.from.place, ...shore.line, shore.to.place);
      const left = shore.to.along,
        ahead = along => (along - left + whole) % whole;
      // the next shore round the frame, with the frame's corners on the way to it
      const next = open.filter(other => !other.used || other === first).sort((a, b) => ahead(a.from.along) - ahead(b.from.along))[0];
      const until = ahead(next.from.along);
      corners
        .filter(([along]) => ahead(along) < until)
        .sort((a, b) => ahead(a[0]) - ahead(b[0]))
        .forEach(([, place]) => ring.push(place));
      shore = next;
    } while (shore !== first);
    outlines.push(cleanLine(ring, true).points);
  }
  return outlines;
}
