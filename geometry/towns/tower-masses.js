/**
 * How a tower is put together: a foot that fills its lot, parts that step back as they rise, a shaft with its corners cut, small steps under its top,
 * and the storeys that hold its machines, behind louvres. What a rule leaves open is drawn by the house's own seed. Worker-safe.
 *
 * ```js
 * import { massesOf } from 'roamwright/geometry/towns/tower-masses.js';
 *
 * const footprint = [[0, 0], [60, 0], [60, -50], [0, -50]], sides = ['street', 'street', 'street', 'street'];
 * // set back four times on the lower half, its corners notched, three small steps at its top
 * massesOf({ footprint, sides, height: 160 }, { foot: [24, 36], steps: [4, 4], inset: [3, 5], by: 0.55, corners: 'notch', cut: 4, cap: { steps: 3, high: 5, inset: 1.8 } }, 7);
 * // one shaft with two storeys of louvres every sixty metres and at its top
 * massesOf({ footprint, sides, height: 210 }, { plant: { every: 60, high: 8 } }, 7);
 * ```
 *
 * @level part
 * @need a skyscraper that steps back as it rises
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { insetPolygon, polygonDepth, polygonSides } from '../../math/plane/polygon.js';

/**
 * How the parts of a tower stand on each other. Lengths are metres.
 * @typedef {object} TowerMasses
 * @property {number[]} [foot] The least and the most height of the part that fills the lot; the whole tower is one shaft if not given.
 * @property {number[]} [steps=[0, 0]] How often it steps back over that, at least and at most.
 * @property {number[]} [inset=[2.5, 4.5]] How far at each step.
 * @property {number} [by=0.6] The share of its height by which the last of those steps is done; over it the shaft rises without one.
 * @property {number} [slender=1] How much farther it steps back at its short ends than at its long sides.
 * @property {'square' | 'notch' | 'chamfer'} [corners='square'] What becomes of its corners over the foot: left, cut out square, or cut off.
 * @property {number} [cut=3] How far along each side a corner is cut.
 * @property {{ steps: number, high: number, inset: number }} [cap] Small steps under the very top: how many, how high and how far back each.
 * @property {{ every?: number, high?: number, top?: boolean }} [plant] Storeys of louvres: one after every so many metres, how high (6), and whether the last ends
 *   the tower (true).
 * @property {number} [least=12] How broad the thinnest part is at least: it steps back no further.
 */

const COURT = 0.35; // how far a tower steps back from its yard, as a share of how far from the street

// A corner between two streets, cut: the points in its place, and the roles of the sides between them.
function cutCorners(outline, roles, kind, cut) {
  const sides = polygonSides(outline),
    points = [],
    looks = [];
  outline.forEach(([x, z], i) => {
    const before = (i + outline.length - 1) % outline.length,
      [into, on] = [sides[before], sides[i]],
      long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]),
      room = Math.min(long(outline[before], outline[i]), long(outline[i], outline[(i + 1) % outline.length])),
      square = Math.abs(into.way[0] * on.way[0] + into.way[1] * on.way[1]) < 0.3,
      by = Math.min(cut, room * 0.24);
    if (roles[before] !== 'street' || roles[i] !== 'street' || !square || by < 0.8) {
      points.push([x, z]);
      looks.push(roles[i]);
      return;
    }
    const start = [x - into.way[0] * by, z - into.way[1] * by],
      end = [x + on.way[0] * by, z + on.way[1] * by];
    points.push(start);
    looks.push('street');
    if (kind === 'notch') {
      points.push([start[0] + on.way[0] * by, start[1] + on.way[1] * by]);
      looks.push('street');
    }
    points.push(end);
    looks.push(roles[i]);
  });
  return [points, looks];
}

/**
 * The parts of a tower, one over another.
 *
 * @param {{ footprint: number[][], sides: string[], height: number }} house Its outline, what each side looks at and its height, metres.
 * @param {TowerMasses} masses How it is put together.
 * @param {number} seed The same seed gives the same tower.
 * @returns {{ outline: number[][], foot: number, top: number, roles: string[], front?: 'louvres', joined?: boolean }[]} From the foot up. `front`: how this part's fronts
 *   are built where they are not as the house's; `joined`: whether the next goes on from it without a roof between.
 */
export function massesOf({ footprint, sides, height }, masses, seed) {
  const { foot, steps = [0, 0], inset = [2.5, 4.5], by = 0.6, slender = 1, corners = 'square', cut = 3, cap, plant, least = 12 } = masses,
    hash = createHash(seed),
    draw = (salt, [low, high]) => low + (high - low) * hash(salt, 3, 71),
    parts = [],
    crown = cap && height > 60 ? cap.steps * cap.high : 0,
    shaftTop = height - crown,
    count = foot ? Math.round(draw(1, steps)) : 0,
    from = foot ? Math.min(draw(2, foot), height * 0.48) : 0;
  let [outline, low] = [footprint, 0];
  const roles = sides,
    broad = points => polygonDepth(points) * 2,
    most = broad(footprint),
    lengths = points =>
      points.map(([x, z], i) => Math.hypot(points[(i + 1) % points.length][0] - x, points[(i + 1) % points.length][1] - z)),
    back = (points, looks, far, ends = slender) => {
      const long = lengths(points),
        middling = Math.max(...long) * 0.75;
      const moved = insetPolygon(
        points,
        looks.map((role, i) => (role === 'party' ? 0 : (role === 'court' ? COURT : 1) * far * (long[i] < middling ? ends : 1))),
      );
      return moved && broad(moved) >= Math.min(least, most * 0.7) ? moved : null;
    };
  if (foot && shaftTop - from > 9) {
    parts.push({ outline, roles, foot: 0, top: from });
    low = from;
    for (let i = 0; i < Math.max(1, count); i++) {
      const next = back(outline, roles, draw(10 + i, inset));
      if (!next) break;
      outline = next;
      const until = i + 1 >= count ? shaftTop : from + (shaftTop * Math.max(by, from / shaftTop + 0.1) - from) * ((i + 1) / count) ** 0.85;
      if (until - low < 6) continue;
      parts.push({ outline, roles, foot: low, top: until });
      low = until;
    }
  } else parts.push({ outline, roles, foot: 0, top: shaftTop });
  parts.at(-1).top = shaftTop;
  if (corners !== 'square')
    for (const part of parts.slice(parts.length > 1 ? 1 : 0))
      [part.outline, part.roles] = cutCorners(part.outline, part.roles, corners, cut);
  for (let i = 0, last = parts.at(-1); crown && i < cap.steps; i++) {
    const next = back(last.outline, last.roles, cap.inset * (1 + 0.3 * i), 1) ?? last.outline;
    parts.push({ outline: next, roles: last.roles, foot: shaftTop + cap.high * i, top: shaftTop + cap.high * (i + 1) });
    last = parts.at(-1);
  }
  return plant ? withPlant(parts, plant) : parts;
}

// Storeys of louvres cut out of the parts, at even heights and under the top.
function withPlant(parts, { every = Infinity, high = 6, top = true }) {
  const whole = parts.at(-1).top;
  return parts.flatMap(part => {
    const cuts = [];
    for (let at = every; at < whole - every * 0.45; at += every) if (at > part.foot + 8 && at + high < part.top - 8) cuts.push(at);
    if (top && part.top === whole && whole - part.foot > high * 2.5) cuts.push(whole - high);
    const rows = [];
    let low = part.foot;
    for (const at of cuts) {
      rows.push({ ...part, foot: low, top: at, joined: true });
      rows.push({ ...part, foot: at, top: at + high, front: 'louvres', joined: at + high < part.top - 0.01 });
      low = at + high;
    }
    if (part.top - low > 0.01) rows.push({ ...part, foot: low });
    return rows;
  });
}
