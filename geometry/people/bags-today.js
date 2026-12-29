/**
 * Bags worn on the body, laid on it once it is dressed: a small bag at the hip by a strap across the breast, a larger one at the
 * side by another, a pack on the back by two. Every strap is drawn taut over the clothes it lies on (figure-straps.js), and the bag hangs from it.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { ROOT } from '../bodies/figure-bones.js';
import { armShare } from './body-build.js';
import { layStrap } from './figure-straps.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { addSheet } from './laid-sheet.js';
import { PART } from './sewn-lines.js';
import { FREE, dim, softBox } from './soft-bag.js';
import { hullOf } from '../../math/plane/taut-line.js';

const BESIDE = 0.022, // metres to either side of the webbing that it lies on
  STRAP = { wide: 0.026, edge: 0.014, from: 0.62 }, // a pack's padded strap: half its breadth, how far about each edge it lies on the shoulder, and how far out its middle runs, a share of the shoulders
  OFF = 0.004,
  STANDS = 0.028; // the most that is worn under a strap is pressed to by it

const HIDE = garmentTag(0.2, KIND.leather),
  CANVAS = garmentTag(0.2, KIND.linen);

// A strap round the trunk through a shoulder and the other hip, and the place on it where a bag hangs.
function slung(on, { at, tilt, wide, colour, side, behind = 0 }) {
  const { body, wearer, far, upon } = on,
    line = layStrap(body, wearer, { at, tilt, wide, thick: 0.003, stands: 0.004, colour, tag: HIDE, upon }, far);
  let best = null;
  for (const place of line)
    if (place.at[0] * side > 0 && place.at[2] > -0.05 - behind && place.at[2] < 0.2 - behind * 2 && (!best || place.at[1] < best.at[1]))
      best = place;
  return best;
}

// The outline of the dressed body at a shoulder, in the plane that runs forward at `x`: from the breast up over the shoulder to the back.
function overShoulder({ at, normal, body, net, build }, x, low) {
  const flat = [];
  for (let i = 0; i < body.off.length; i++) {
    const q = i * 3;
    if (Math.abs(at[q] - x) > STRAP.edge || at[q + 1] < low || armShare(net.at[q], net.at[q + 1], build.fem) > 0.6) continue;
    const out = Math.min(body.off[i], STANDS) + OFF;
    flat.push([at[q + 2] + normal[q + 2] * out, at[q + 1] + normal[q + 1] * out]);
  }
  if (flat.length < 6) return [];
  // round it from the lowest before to the lowest behind, over the top
  const line = hullOf(flat),
    start = line.reduce((best, p, i) => (p[0] - p[1] > line[best][0] - line[best][1] ? i : best), 0),
    turned = [...line.slice(start), ...line.slice(0, start)],
    end = turned.findIndex((p, i) => i > 1 && p[0] < 0 && p[1] < low + 0.05);
  return end > 0 ? turned.slice(0, end + 1) : turned;
}

// How far forward the clothes come that hang clear of the body there, at a place before the breast.
function clothBefore(upon, fem) {
  const cloth = [];
  for (const { made } of upon)
    for (let i = 0; i < made.at.length; i += 3)
      if (made.at[i + 2] > 0 && made.at[i + 1] > 1 && armShare(made.base[i], made.base[i + 1], fem) < 0.2)
        cloth.push([made.at[i], made.at[i + 1], made.at[i + 2]]);
  return (x, y) => {
    let far = -Infinity;
    for (const [cx, cy, cz] of cloth) if ((cx - x) ** 2 + (cy - y) ** 2 < BESIDE ** 2) far = Math.max(far, cz);
    return far;
  };
}

// The way a strap goes on from before the arm, round the side and back to the foot of the bag, from the place `begins` to `ends`: drawn taut over
// the very cloth of the garments it is `upon`, so that it lies on them and no arm beside the body is in it.
function roundSide({ build }, upon, side, begins, ends, count) {
  const flat = [],
    turnOf = (x, z) => Math.atan2(x * side, z),
    [first, last] = [begins, ends].map(([x, , z]) => turnOf(x, z));
  for (const { made } of upon)
    for (let i = 0; i < made.at.length; i += 3) {
      const [x, y, z] = made.at.subarray(i, i + 3);
      if (x * side <= 0 || armShare(made.base[i], made.base[i + 1], build.fem) > 0.2) continue;
      const share = (turnOf(x, z) - first) / (last - first);
      if (share < 0 || share > 1 || Math.abs(y - lerp(begins[1], ends[1], share)) > BESIDE) continue;
      const far = Math.hypot(x, z);
      flat.push([x * side * (1 + OFF / far), z * (1 + OFF / far)]);
    }
  const [from, to] = [begins, ends].map(([x, , z]) => [x * side, z]),
    hull = hullOf([...flat, from, to, [0, 0]]),
    at = hull.findIndex(p => p[0] === 0 && p[1] === 0),
    round = [...hull.slice(at + 1), ...hull.slice(0, at)],
    way = turnOf(round[0][0] * side, round[0][1]) < turnOf(round.at(-1)[0] * side, round.at(-1)[1]) ? round : round.toReversed();
  return evenly(way.length < 3 ? [from, from.map((v, k) => (v + to[k]) / 2), to] : way, count + 1).map(([x, z], i, line) => {
    const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(count, i + 1)]],
      along = [after[0] - before[0], after[1] - before[1]],
      long = Math.hypot(...along) || 1;
    return { at: [side * x, lerp(begins[1], ends[1], i / count), z], way: [(side * -along[1]) / long, along[0] / long] };
  });
}

// What is left of a line that goes up from its first point, from a height on.
function from(line, height) {
  const i = line.findIndex(p => p[1] > height);
  if (i < 1) return line;
  const [a, b] = [line[i - 1], line[i]];
  return [[lerp(a[0], b[0], (height - a[1]) / (b[1] - a[1])), height], ...line.slice(i)];
}

// Even places along a line in a plane, or none if there is no line.
function evenly(line, count) {
  if (line.length < 3) return [];
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return Array.from({ length: count }, (_, k) => {
    const s = (k / (count - 1)) * far[far.length - 1];
    let i = 1;
    while (i < line.length - 1 && far[i] < s) i++;
    const t = (s - far[i - 1]) / (far[i] - far[i - 1] || 1);
    return [lerp(line[i - 1][0], line[i][0], t), lerp(line[i - 1][1], line[i][1], t)];
  });
}

/** The bags, as patterns' `lay` (dressing.js). `clothing.side` 1 or -1: at which hip. */
export const BAGS_TODAY = Object.freeze({
  'cross bag': on => {
    const { clothing, colour, far } = on,
      side = clothing.side ?? 1,
      place = slung(on, { at: [0.035 * side, 1.205, 0], tilt: [0.884 * side, 0.468, 0], wide: 0.024, colour: dim(colour, 0.8), side });
    if (!place) return;
    const out = [side * 0.86, 0, 0.51];
    softBox(on, {
      middle: [place.at[0] + out[0] * 0.035, place.at[1] - 0.07, place.at[2] + out[2] * 0.035],
      size: [0.1, 0.078, 0.034],
      out,
      colour,
      tag: HIDE,
    });
    if (!far)
      softBox(on, {
        middle: [place.at[0] + out[0] * 0.066, place.at[1] - 0.04, place.at[2] + out[2] * 0.066],
        size: [0.094, 0.046, 0.007],
        out,
        colour: dim(colour, 0.86),
        tag: HIDE,
      });
  },
  backpack: on => {
    const { body, build, wearer, upon, colour, far } = on,
      cloth = dim(colour, 0.75);
    const before = clothBefore(upon, build.fem),
      ends = {}; // where each strap ends before
    let behind = 0.1;
    for (const side of [-1, 1]) {
      // each edge lies on the shoulder where it runs, so that the strap slopes with it
      const x = side * build.sx * STRAP.from,
        count = far ? 7 : 20,
        lines = [-1, 0, 1].map(u => overShoulder(wearer, x + side * u * STRAP.wide * 0.7, 1.12)),
        foot = Math.max(...lines.map(line => line[0]?.[1] ?? 9)),
        paths = lines.map(line => evenly(from(line, foot), count));
      if (paths.some(path => !path.length)) continue;
      behind = Math.max(behind, ...paths.flat().map(([z]) => -z));
      const [inner, , outer] = paths,
        rows = inner.map((_, i) => {
          // out toward the arm as it goes down before, as such a strap does, and narrow where the webbing takes over
          const t = i / (count - 1),
            mid = x + side * 0.02 * Math.max(0, 1 - t * 2.4) ** 1.5,
            half = STRAP.wide * lerp(0.5, 1, Math.min(1, t * 14)),
            lead = paths.map(path => {
              const [az, ay] = path[Math.max(0, i - 1)],
                [bz, by] = path[Math.min(count - 1, i + 1)],
                l = Math.hypot(bz - az, by - ay) || 1;
              return [(by - ay) / l, -(bz - az) / l];
            });
          if (!i) ends[side] = [mid, Math.max(inner[0][1], outer[0][1]) + 0.012, Math.max(outer[0][0], before(mid, outer[0][1])) + 0.002];
          return [-1, -0.86, 0, 0.86, 1].map((u, j) => {
            const off = j === 0 || j === 4 ? -0.002 : 0.007,
              out = 1 - side * u, // how far toward the outer edge: 1 its middle, 2 the edge
              n = out < 1 ? 0 : 1,
              at = k => lerp(paths[n][i][k], paths[n + 1][i][k], out - n) + lerp(lead[n][k], lead[n + 1][k], out - n) * off;
            const [across, y, z] = [mid - u * half, at(1), at(0)];
            // low before the breast it lies on what hangs there
            return [across, y, t < 0.5 && z > 0 ? Math.max(z, before(across, y) + off * sstep(0.5, 0.3, t)) : z];
          });
        });
      addSheet(body, build, {
        rows,
        follows: () => [ROOT, 1],
        colour: () => cloth,
        tag: CANVAS,
        lines: (i, j) => [Math.round(Math.min(j, 4 - j) * 12), FREE, i * 20, i * 20],
        cut: [0, PART.strap, 6, 0],
      });
    }
    for (const side of [-1, 1]) {
      if (!ends[side]) continue;
      // the webbing that draws it in, thinner than the padded strap above
      const [half, line] = [0.011, roundSide(wearer, upon, side, ends[side], [side * 0.12, 1.04, -behind - 0.02], far ? 4 : 16)],
        rows = line.map(({ at: [x, y, z], way }) =>
          [-1, -0.8, 0.8, 1].map((u, j) => {
            const off = j === 0 || j === 3 ? -0.002 : 0.003;
            return [x + way[0] * off, y + side * u * half, z + way[1] * off];
          }),
        );
      addSheet(body, build, {
        rows,
        follows: () => [ROOT, 1],
        colour: () => dim(cloth, 0.6),
        tag: CANVAS,
        lines: (i, j) => [Math.round(Math.min(j, 3 - j) * 6), FREE, i * 20, i * 20],
        cut: [0, PART.strap, 0, 0],
      });
    }
    const middle = [0, 1.215, -behind - 0.068];
    softBox(on, { middle, size: [0.142, 0.215, 0.078], out: [0, 0, -1], colour, tag: CANVAS, sag: 0.25 });
    softBox(on, {
      middle: [0, 1.12, -behind - 0.142],
      size: [0.112, 0.095, 0.026],
      out: [0, 0, -1],
      colour: dim(colour, 0.9),
      tag: CANVAS,
      sag: 0.3,
    });
  },
  'shoulder bag': on => {
    const { clothing, colour } = on,
      side = clothing.side ?? 1,
      place = slung(on, {
        at: [0.035 * side, 1.205, 0],
        tilt: [0.884 * side, 0.468, 0],
        wide: 0.03,
        colour: dim(colour, 0.8),
        side,
        behind: 0.14,
      });
    if (!place) return;
    // behind the hip, out of the way of the arm that hangs there (motion/crowds/crowd-pose.js)
    const out = [side * 0.73, 0, -0.68];
    softBox(on, {
      middle: [place.at[0] + out[0] * 0.042, place.at[1] - 0.12, place.at[2] + out[2] * 0.042],
      size: [0.13, 0.125, 0.032],
      out,
      colour,
      tag: HIDE,
    });
  },
});
