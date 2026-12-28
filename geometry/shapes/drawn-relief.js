/**
 * A relief drawn in strokes: a small raised picture with an outline of its own, as on a pendant, a brooch, a seal, a coin or a plaque over a door. Each stroke is a line
 * that swells and thins and stands up round over the others; one that is `cut` goes down into them. Where strokes meet the ground between them is darker,
 * as old silver is.
 *
 * ```js
 * // a sprig: its stalk, two leaves beside it and a line cut into each
 * const leaf = side => ({ line: [[0, 0.1], [side * 0.3, 0.5], [side * 0.34, 0.8]], wide: [0.03, 0.13, 0.01], high: 0.1 });
 * const vein = side => ({ line: [[side * 0.08, 0.2], [side * 0.3, 0.6]], wide: [0.012, 0.004], high: 0.03, cut: true });
 * drawRelief(into, [{ line: [[0, 0], [0, 1]], wide: [0.03, 0.02], high: 0.12 }, leaf(-1), leaf(1), vein(-1), vein(1)], { size: 0.2, colour: [0.5, 0.36, 0.1] });
 * ```
 *
 * @level matter
 * @need a small raised picture on a pendant, a brooch, a seal or a plaque
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';

const BESIDE = 0.12, // so far from a stroke it is still told how far
  SQUARE = 0.05, // the squares a picture's strokes are sorted into, in its own measure
  DOME = 0.62, // how full the round of a stroke is where it does not say
  AROUND = [
    [1, 0],
    [0.7, 0.7],
    [0, 1],
    [-0.7, 0.7],
    [-1, 0],
    [-0.7, -0.7],
    [0, -1],
    [0.7, -0.7],
  ],
  DEEPEST = 0.09; // of the relief's own height: ground that lies so far under what is round it is as dark as it gets

/**
 * A stroke, in the picture's own measure.
 * @typedef {object} Stroke
 * @property {number[][]} line The points it runs through, `[aside, up]`: two or more, or one for a dot.
 * @property {number[]} wide Half its breadth at each of them; fewer are spread over the line.
 * @property {number | number[]} high How high its middle stands over its foot, along the line as `wide`.
 * @property {number} [lift=0] How high its foot stands, for one that lies on others.
 * @property {number} [flat=0.62] How full its round is: 0.5 half a circle, less a flat back with steep edges, 1 a low swell.
 * @property {boolean} [cut=false] Whether it is cut into the others instead: a groove, an eye.
 */

// A number of a list at a share of the way along it.
const alongList = (list, t) => {
  if (!Array.isArray(list)) return list;
  const at = t * (list.length - 1),
    i = Math.min(list.length - 2, Math.floor(at));
  return list.length < 2 ? list[0] : lerp(list[i], list[i + 1], at - i);
};

// A stroke's line made soft, as pieces with their breadth, their height and what box they can reach.
function piecesOf({ line, wide, high, lift = 0, flat = DOME, cut = false }) {
  const soft = line.length < 3 ? line : softened(line),
    last = Math.max(1, soft.length - 1);
  return soft.slice(0, last).map((from, i) => {
    const to = soft[i + 1] ?? from,
      w = [alongList(wide, i / last), alongList(wide, (i + 1) / last)],
      reach = Math.max(...w) + BESIDE;
    return {
      from,
      way: [to[0] - from[0], to[1] - from[1]],
      w,
      h: [alongList(high, i / last), alongList(high, (i + 1) / last)],
      lift,
      flat,
      cut,
      box: [0, 1].map(k => [Math.min(from[k], to[k]) - reach, Math.max(from[k], to[k]) + reach]),
    };
  });
}

// A line through the same points with no corners at them (Catmull and Rom's).
function softened(line, parts = 6) {
  const out = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b, c, d] = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(line.length - 1, i + 2)]];
    for (let j = 0; j < parts; j++) {
      const t = j / parts;
      out.push(
        [0, 1].map(
          k => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k]))),
        ),
      );
    }
  }
  out.push(line.at(-1));
  return out;
}

// The pieces that can say something of a place, `reach` beyond their own breadth: found once for each small square of the picture.
function piecesNear(pieces, reach) {
  const squares = new Map(),
    boxes = pieces.map(({ from, way, w }) => {
      const far = Math.max(...w) + reach;
      return [0, 1].flatMap(k => [Math.min(from[k], from[k] + way[k]) - far, Math.max(from[k], from[k] + way[k]) + far]);
    });
  return (x, y) => {
    const [column, row] = [Math.floor(x / SQUARE), Math.floor(y / SQUARE)],
      name = column * 65536 + row;
    let near = squares.get(name);
    if (!near) {
      const [left, low] = [column * SQUARE, row * SQUARE];
      near = pieces.filter((_, i) => {
        const [x0, x1, y0, y1] = boxes[i];
        return x0 <= left + SQUARE && x1 >= left && y0 <= low + SQUARE && y1 >= low;
      });
      squares.set(name, near);
    }
    return near;
  };
}

// Where a place lies beside a piece of a stroke: how far from its middle line, and at what share of its length.
function beside({ from, way }, x, y, out) {
  const dx = x - from[0],
    dy = y - from[1],
    t = clamp((dx * way[0] + dy * way[1]) / (way[0] ** 2 + way[1] ** 2 || 1), 0, 1);
  out[0] = Math.hypot(dx - way[0] * t, dy - way[1] * t);
  out[1] = t;
  return out;
}

/**
 * What a picture of strokes is at a place of it.
 *
 * @param {Stroke[]} strokes
 * @returns {{ insideAt: function(number, number): number, highAt: function(number, number): number }} How far inside its outline a place is, less than 0 outside, and how high it stands there.
 */
export function reliefField(strokes) {
  const pieces = strokes.flatMap(piecesOf),
    about = piecesNear(pieces.filter(({ cut }) => !cut), BESIDE), // prettier-ignore
    under = piecesNear(pieces, 0),
    _at = [0, 0];
  return {
    insideAt(x, y) {
      let inside = -BESIDE;
      for (const piece of about(x, y)) {
        const [off, t] = beside(piece, x, y, _at);
        inside = Math.max(inside, lerp(piece.w[0], piece.w[1], t) - off);
      }
      return inside;
    },
    highAt(x, y) {
      let high = 0,
        down = 0;
      for (const piece of under(x, y)) {
        const [off, t] = beside(piece, x, y, _at),
          half = lerp(piece.w[0], piece.w[1], t);
        if (off >= half) continue;
        const round = (1 - (off / half) ** 2) ** piece.flat * lerp(piece.h[0], piece.h[1], t);
        if (piece.cut) down = Math.max(down, round);
        else high = Math.max(high, piece.lift + round);
      }
      return Math.max(0, high - down);
    },
  };
}

/**
 * Draws it: standing upright and looking along +z, its flat back at z = 0.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} into
 * @param {Stroke[]} strokes
 * @param {object} options
 * @param {number[]} options.colour Linear.
 * @param {number} [options.size=1] Metres to one of the picture's own measure.
 * @param {number} [options.aside=1] Times as broad as it is drawn.
 * @param {number} [options.plate=0.04] How thick it is at its edge, in the picture's measure.
 * @param {number} [options.dark=0.7] How dark the grooves are: 0 as bright as the rest, 1 black.
 * @param {((dirt: number) => number) | null} [options.tag=null] What a point is told to its material to be made of (garment-tags.js), by how deep in a groove it lies, 0 to 1.
 * @param {number} [options.fine=48] Squares of its net to one of the picture's measure, 12 or more.
 * @param {boolean} [options.backed=true] Whether its flat back is drawn; one that lies on something for good needs none.
 */
export function drawRelief(into, strokes, { colour, size = 1, aside = 1, plate = 0.04, dark = 0.7, tag = null, fine = 48, backed = true }) {
  const { insideAt, highAt } = reliefField(strokes),
    pieces = strokes.filter(({ cut }) => !cut).flatMap(piecesOf),
    [[left, right], [low, high]] = [0, 1].map(k => [
      Math.min(...pieces.map(({ box }) => box[k][0])),
      Math.max(...pieces.map(({ box }) => box[k][1])),
    ]),
    step = 1 / fine,
    columns = Math.ceil((right - left) / step) + 1,
    rows = Math.ceil((high - low) / step) + 1,
    most = Math.max(...strokes.filter(({ cut }) => !cut).map(({ high: tall, lift = 0 }) => lift + Math.max(...[tall].flat()))),
    first = into.count / 3,
    bone = into.bone ?? 0,
    net = new Float64Array(columns * rows),
    ids = new Map(),
    front = [],
    corners = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) net[r * columns + c] = insideAt(left + c * step, low + r * step);
  const before = into.tv;
  const put = (x, y, z, n, dirt) => {
    if (tag) into.tv = tag(dirt);
    const nx = n[0] / aside,
      l = Math.hypot(nx, n[1], n[2]) || 1;
    into.raw(x * size * aside, y * size, z * size, nx / l, n[1] / l, n[2] / l, ...colour.map(v => v * (1 - dark * dirt)), bone, bone, 1);
    return into.count / 3 - 1 - first;
  };
  // A point of the front, lit by the slope of the height there and darkened where it lies lower than what is round it.
  const point = (x, y, inner) => {
    // (on the outline itself it stands on the edge, where the wall under it begins)
    const z = inner ? highAt(x, y) : 0,
      e = step * 0.6,
      slope = [highAt(x - e, y) - highAt(x + e, y), highAt(x, y - e) - highAt(x, y + e), 2 * e];
    let over = 0;
    for (const [ax, ay] of AROUND) over += Math.max(0, highAt(x + ax * step * 1.8, y + ay * step * 1.8) - z) / AROUND.length;
    front.push([x, y]);
    return put(x, y, plate + z, slope, Math.min(1, over / (most * DEEPEST)));
  };
  // The net's own point, or where the outline crosses between two of them: each is made once.
  const at = (i, j = i) => {
    const key = i < j ? `${i} ${j}` : `${j} ${i}`;
    if (!ids.has(key)) {
      const [a, b] = [i, j].map(n => [left + (n % columns) * step, low + Math.floor(n / columns) * step]),
        t = i === j ? 0 : net[i] / (net[i] - net[j]);
      ids.set(key, point(lerp(a[0], b[0], t), lerp(a[1], b[1], t), i === j));
    }
    return ids.get(key);
  };
  const rim = [];
  const triangle = three => {
    const inside = three.filter(i => net[i] > 0).length;
    if (!inside) return;
    if (inside === 3) {
      corners.push(...three.map(i => at(i)));
      return;
    }
    // turned until the odd one of the three is first
    while (net[three[0]] > 0 !== (inside === 1) || net[three[1]] > 0 !== net[three[2]] > 0) three.push(three.shift());
    const [a, b, c] = three;
    if (inside === 1) {
      corners.push(at(a), at(a, b), at(a, c));
      rim.push([at(a, b), at(a, c)]);
    } else {
      corners.push(at(b), at(c), at(a, b), at(a, b), at(c), at(a, c));
      rim.push([at(a, c), at(a, b)]);
    }
  };
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < columns - 1; c++) {
      const i = r * columns + c;
      triangle([i, i + 1, i + columns + 1]);
      triangle([i, i + columns + 1, i + columns]);
    }
  // its flat back, and the edge between the two
  if (backed) {
    const back = front.map(([x, y]) => put(x, y, 0, [0, 0, -1], 0.5)),
      drawn = corners.length;
    for (let t = 0; t < drawn; t += 3) corners.push(back[corners[t]], back[corners[t + 2]], back[corners[t + 1]]);
  }
  for (const [a, b] of rim) {
    const [p, q] = [front[a], front[b]],
      n = [q[1] - p[1], p[0] - q[0], 0],
      four = [p, q].flatMap(([x, y]) => [put(x, y, plate, n, 0.3), put(x, y, 0, n, 0.8)]);
    corners.push(four[0], four[1], four[2], four[2], four[1], four[3]);
  }
  into.tv = before;
  into.triangles(first, corners);
}
