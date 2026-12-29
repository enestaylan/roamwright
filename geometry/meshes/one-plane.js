/**
 * Faces that lie over each other in one plane, or nearer to each other than the card's depth can tell from where they are seen: there each pixel is now of the one
 * and now of the other, and the place flickers as one moves. Bodies go in as triangles, pairs of faces come out with their place and size. Worker-safe.
 *
 * ```js
 * const finder = createPlaneFinder({ reach: 60 }),
 *   squareAt = (y, side) => [0, y, 0, 0, y, side, side, y, side, 0, y, 0, side, y, side, side, y, 0]; // two triangles, seen from above
 * finder.add({ name: 'table', position: squareAt(0.75, 1), look: 0x8a5a33 });
 * finder.add({ name: 'cloth', position: squareAt(0.75, 0.6), look: 0xffffff });
 * for (const { bodies, at, area, gap } of finder.find()) console.log(bodies.join(' and '), at, area, gap);
 * ```
 *
 * @level matter
 * @need whether anything built flickers because two faces lie in one plane
 * @module
 */
import { roomier } from '../../math/numbers/array-room.js';

/** How a picture is taken and how much is looked for, unless told otherwise. */
export const ONE_PLANE = Object.freeze({
  near: 0.18, // metres before the eye at which a picture's depth begins
  bits: 24, // of the depth buffer
  dot: 0.0005, // radians: what one dot of the picture sees, at 2160 lines
  reach: 60, // metres from which a face is seen at the most
  steps: 2, // of the depth buffer that two faces need between them, for the card rounds each
  least: 0.0004, // square metres two faces share at the least
  thin: 0.002, // metres that what they share is wide at the least
  hair: 0.0002, // metres under which a gap is none, from however near it is seen
});

const COS = 0.99995, // of the angle under which two planes count as one: half a degree
  COLOUR = 6, // of 255: colours nearer than this are one to the eye
  LARGE = 1, // metres: a larger triangle lies in the cells of a finer grid, or everything small would be held against every wall
  FINER = 3, // by how many levels
  LOWEST = -7, // the smallest cell has a side of 2 ** LOWEST metres
  HIDES = 0.012, // metres before a face within which another hides it
  LOOKS_OUT = 1.2; // metres to which one looks out from a face, for whether it can be seen

const TURNS = 8, // parts of one of a direction's three numbers: faces are held only against those that look nearly the same way
  AWRY = 0.01; // how much each of these may differ in two planes that count as one
const levelOf = size => Math.max(LOWEST, Math.ceil(Math.log2(Math.max(size, 1e-6))));
const hashOf = (level, x, y, z, way = 0) => {
  let h =
    Math.imul(level + 64, 73856093) ^ Math.imul(x, 19349663) ^ Math.imul(y, 83492791) ^ Math.imul(z, 50331653) ^ Math.imul(way, 39916801);
  h ^= h >>> 15;
  return Math.imul(h, 2246822519) >>> 0;
};

// A direction as one number, and all those that a direction near to it may have. Upright and level faces lie in the middle of a part, not between two.
const partOf = value => Math.round(value * TURNS) + 16;
const wayOf = (x, y, z) => partOf(x) + partOf(y) * 64 + partOf(z) * 4096;
function waysNear(x, y, z, ways) {
  for (const a of [x - AWRY, x + AWRY])
    for (const b of [y - AWRY, y + AWRY])
      for (const c of [z - AWRY, z + AWRY]) {
        const way = wayOf(a, b, c);
        if (!ways.includes(way)) ways.push(way);
      }
  return ways;
}

// What of a flat polygon (`x, y, off` for each corner) lies where a linear measure of its corners is not under nought.
function clip(points, count, measure, out) {
  let kept = 0;
  for (let i = 0; i < count; i++) {
    const a = i * 3,
      b = ((i + 1) % count) * 3,
      ma = measure(points[a], points[a + 1], points[a + 2]),
      mb = measure(points[b], points[b + 1], points[b + 2]);
    if (ma >= 0) {
      for (let k = 0; k < 3; k++) out[kept * 3 + k] = points[a + k];
      kept++;
    }
    if (ma >= 0 !== mb >= 0) {
      const t = ma / (ma - mb);
      for (let k = 0; k < 3; k++) out[kept * 3 + k] = points[a + k] + (points[b + k] - points[a + k]) * t;
      kept++;
    }
  }
  return kept;
}

const isNearColour = (one, other) => {
  for (let shift = 0; shift < 24; shift += 8) if (Math.abs(((one >> shift) & 255) - ((other >> shift) & 255)) > COLOUR) return false;
  return true;
};

/**
 * Begins a search.
 *
 * @param {Partial<typeof ONE_PLANE>} [options] Of {@link ONE_PLANE}, what is otherwise.
 * @returns {{ add: (body: object) => void, find: () => object[], triangles: number }} `add` takes a body: its `name`; its `position`, three numbers a corner, and its `index`, if it has
 *   one; `matrix`, sixteen numbers that lay it, if any; `look`, the colour of its faces as one number, or `lookAt(corner)` that gives the colour at one; `stuff`, what it is of, and `light`, by what it is lit: two faces of one stuff, colour and light
 *   may lie over each other unseen; `isDouble`, seen from both sides; `lift`, how many steps of the depth buffer it is drawn nearer than it lies (a material's `polygonOffset`); `group`, bodies of one group are not held against each other.
 *   `find` gives the pairs, the largest first: `{ bodies, stuffs, lights, colours, at, from, to, wide, area, gap, normal, places }`, `at` a point of the largest shared piece, `from` and `to` the corners of the box round all of them, `gap` the least distance in metres, `area` all they share in square metres, `places` how many pieces it is in.
 */
export function createPlaneFinder(options = {}) {
  const { near, bits, dot, reach, steps, least, thin, hair } = { ...ONE_PLANE, ...options },
    stepAt = far => (far * far) / (near * 2 ** bits), // metres one step of the depth buffer is worth so far off
    widest = Math.max(hair, steps * stepAt(reach)),
    // a strip that is `wide` is no wider than a dot from farther off
    neededAt = wide => Math.max(hair, steps * stepAt(Math.min(reach, wide / dot))),
    bodies = [];
  let corners = new Float64Array(9 * 1024),
    planes = new Float64Array(4 * 1024),
    owners = new Int32Array(1024),
    looks = new Uint32Array(1024),
    count = 0;

  function add({
    name,
    position,
    index = null,
    matrix = null,
    look = 0xffffff,
    lookAt = null,
    stuff = '',
    light = 0,
    isDouble = false,
    lift = 0,
    group = null,
  }) {
    const body = bodies.push({ name, stuff, light, isDouble, lift, group }) - 1,
      many = index ? index.length : position.length / 3,
      laid = matrix;
    for (let i = 0; i + 2 < many; i += 3) {
      if ((count + 1) * 9 > corners.length) {
        corners = roomier(corners, count * 18);
        planes = roomier(planes, count * 8);
        owners = roomier(owners, count * 2);
        looks = roomier(looks, count * 2);
      }
      const at = count * 9;
      for (let k = 0; k < 3; k++) {
        const from = (index ? index[i + k] : i + k) * 3,
          x = position[from],
          y = position[from + 1],
          z = position[from + 2];
        if (laid) {
          corners[at + k * 3] = laid[0] * x + laid[4] * y + laid[8] * z + laid[12];
          corners[at + k * 3 + 1] = laid[1] * x + laid[5] * y + laid[9] * z + laid[13];
          corners[at + k * 3 + 2] = laid[2] * x + laid[6] * y + laid[10] * z + laid[14];
        } else for (let c = 0; c < 3; c++) corners[at + k * 3 + c] = position[from + c];
      }
      const ax = corners[at + 3] - corners[at],
        ay = corners[at + 4] - corners[at + 1],
        az = corners[at + 5] - corners[at + 2],
        bx = corners[at + 6] - corners[at],
        by = corners[at + 7] - corners[at + 1],
        bz = corners[at + 8] - corners[at + 2],
        nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx,
        long = Math.hypot(nx, ny, nz);
      if (!(long > 1e-7)) continue; // no face, or a needle
      planes[count * 4] = nx / long;
      planes[count * 4 + 1] = ny / long;
      planes[count * 4 + 2] = nz / long;
      planes[count * 4 + 3] = (nx * corners[at] + ny * corners[at + 1] + nz * corners[at + 2]) / long;
      owners[count] = body;
      looks[count] = lookAt ? lookAt(index ? index[i] : i) : look;
      count++;
    }
  }

  // Which triangles can lie over one of another group: those that touch no other group's box, nor a triangle of what has no group, cannot, and need not be looked at. In a furnished
  // room these are nearly all: a chair meets the floor with its feet.
  function besideOthers(low, high) {
    const meets = new Uint8Array(count),
      groups = new Map(), // of each its box and its triangles
      loose = [];
    for (let i = 0; i < count; i++) {
      const { group } = bodies[owners[i]];
      if (group === null) {
        meets[i] = 1;
        loose.push(i);
        continue;
      }
      let own = groups.get(group);
      if (!own) groups.set(group, (own = { box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], all: [] }));
      own.all.push(i);
      for (let c = 0; c < 3; c++) {
        if (low[i * 3 + c] < own.box[c]) own.box[c] = low[i * 3 + c];
        if (high[i * 3 + c] > own.box[c + 3]) own.box[c + 3] = high[i * 3 + c];
      }
    }
    const touch = (a, b) => a[0] <= b[3] && a[3] >= b[0] && a[1] <= b[4] && a[4] >= b[1] && a[2] <= b[5] && a[5] >= b[2],
      boxes = loose.map(i => [low[i * 3], low[i * 3 + 1], low[i * 3 + 2], high[i * 3], high[i * 3 + 1], high[i * 3 + 2]]),
      each = [...groups.values()];
    for (const own of each) {
      const others = [...each.filter(other => other !== own).map(({ box }) => box), ...boxes].filter(box => touch(own.box, box));
      if (!others.length) continue;
      for (const i of own.all)
        for (const box of others)
          if (
            low[i * 3] <= box[3] &&
            high[i * 3] >= box[0] &&
            low[i * 3 + 1] <= box[4] &&
            high[i * 3 + 1] >= box[1] &&
            low[i * 3 + 2] <= box[5] &&
            high[i * 3 + 2] >= box[2]
          ) {
            meets[i] = 1;
            break;
          }
    }
    return meets;
  }

  function find() {
    // every triangle lies in the cells it touches of a grid as coarse as it is large
    const low = new Float32Array(count * 3),
      high = new Float32Array(count * 3),
      levels = new Int8Array(count);
    const cellsOf = (i, level, visit) => {
      const side = 2 ** level;
      for (let x = Math.floor(low[i * 3] / side), x1 = Math.floor(high[i * 3] / side); x <= x1; x++)
        for (let y = Math.floor(low[i * 3 + 1] / side), y1 = Math.floor(high[i * 3 + 1] / side); y <= y1; y++)
          for (let z = Math.floor(low[i * 3 + 2] / side), z1 = Math.floor(high[i * 3 + 2] / side); z <= z1; z++) visit(x, y, z);
    };
    for (let i = 0; i < count; i++) {
      let size = 0;
      for (let c = 0; c < 3; c++) {
        const a = corners[i * 9 + c],
          b = corners[i * 9 + 3 + c],
          d = corners[i * 9 + 6 + c];
        low[i * 3 + c] = Math.min(a, b, d) - widest;
        high[i * 3 + c] = Math.max(a, b, d) + widest;
        size = Math.max(size, high[i * 3 + c] - low[i * 3 + c]);
      }
      levels[i] = size > LARGE ? levelOf(size) - FINER : levelOf(size);
    }
    const meets = besideOthers(low, high);
    // the grid as a table: in each cell the triangles that look one way, or all of them
    const gridOf = (lookOf, isIn) => {
      let entries = 0;
      for (let i = 0; i < count; i++) if (isIn(i)) cellsOf(i, levels[i], () => entries++);
      const slots = 2 ** Math.ceil(Math.log2(Math.max(16, entries * 2))),
        heads = new Int32Array(slots).fill(-1),
        nexts = new Int32Array(entries),
        whose = new Int32Array(entries),
        keys = new Uint32Array(entries); // the whole hash, so that two cells of one slot are told apart
      let entry = 0;
      for (let i = 0; i < count; i++) {
        if (!isIn(i)) continue;
        const way = lookOf(i);
        cellsOf(i, levels[i], (x, y, z) => {
          const key = hashOf(levels[i], x, y, z, way),
            slot = key & (slots - 1);
          whose[entry] = i;
          keys[entry] = key;
          nexts[entry] = heads[slot];
          heads[slot] = entry++;
        });
      }
      return (level, x, y, z, way, visit) => {
        const key = hashOf(level, x, y, z, way);
        for (let at = heads[key & (slots - 1)]; at >= 0; at = nexts[at]) if (keys[at] === key) visit(whose[at]);
      };
    };

    const found = new Map(),
      seen = new Int32Array(count).fill(-1),
      sorted = [...new Set(levels)].sort((a, b) => a - b);
    let [poly, other] = [new Float64Array(64), new Float64Array(64)];

    // Whether two triangles have the same three corners.
    const isOne = (i, k) =>
      [0, 3, 6].every(a => [0, 3, 6].some(b => [0, 1, 2].every(c => corners[i * 9 + a + c] === corners[k * 9 + b + c])));

    // What two triangles share where they lie nearer to each other than one sees apart.
    function meet(i, k) {
      for (let c = 0; c < 3; c++) if (low[i * 3 + c] > high[k * 3 + c] || high[i * 3 + c] < low[k * 3 + c]) return;
      const ofOne = i * 4,
        ofOther = k * 4,
        cos = planes[ofOne] * planes[ofOther] + planes[ofOne + 1] * planes[ofOther + 1] + planes[ofOne + 2] * planes[ofOther + 2];
      if (Math.abs(cos) < COS) return;
      const [one, two] = [bodies[owners[i]], bodies[owners[k]]];
      if (one.group !== null && one.group === two.group) return;
      if (cos < 0 && !one.isDouble && !two.isDouble) return; // back to back: never seen together
      if (one.lift !== two.lift) return;
      if (one.stuff === two.stuff && one.light === two.light && isNearColour(looks[i], looks[k])) return;
      if (one.stuff === two.stuff && isOne(i, k)) return; // the same three corners give the same depths: of one body the last drawn is always seen
      const [nx, ny, nz, across] = [planes[ofOne], planes[ofOne + 1], planes[ofOne + 2], planes[ofOne + 3]],
        [ax, ay, az] = [Math.abs(nx), Math.abs(ny), Math.abs(nz)],
        // the two axes the plane is laid flat along
        [u, v, flat] = ax >= ay && ax >= az ? [1, 2, ax] : ay >= az ? [2, 0, ay] : [0, 1, az],
        sign = [nx, ny, nz][3 - u - v] > 0 ? 1 : -1;
      let isOff = 0;
      for (let c = 0; c < 3; c++) {
        const at = k * 9 + c * 3,
          off = nx * corners[at] + ny * corners[at + 1] + nz * corners[at + 2] - across;
        poly[c * 3] = corners[at + u];
        poly[c * 3 + 1] = corners[at + v];
        poly[c * 3 + 2] = off;
        isOff += off > widest ? 1 : off < -widest ? -1 : 0;
      }
      if (Math.abs(isOff) === 3) return;
      let many = 3;
      for (let c = 0; c < 3 && many > 2; c++) {
        const a = i * 9 + c * 3,
          b = i * 9 + ((c + 1) % 3) * 3,
          [x, y] = [corners[a + u], corners[a + v]],
          [wx, wy] = [corners[b + u] - x, corners[b + v] - y];
        many = clip(poly, many, (px, py) => sign * (wx * (py - y) - wy * (px - x)), other);
        [poly, other] = [other, poly];
      }
      if (many < 3) return;
      const sizeOf = () => {
        let [area, round] = [0, 0];
        for (let c = 0; c < many; c++) {
          const [a, b] = [c * 3, ((c + 1) % many) * 3];
          area += poly[a] * poly[b + 1] - poly[b] * poly[a + 1];
          round += Math.hypot(poly[b] - poly[a], poly[b + 1] - poly[a + 1]);
        }
        return { area: Math.abs(area) / 2 / flat, wide: round ? Math.abs(area) / round : 0 };
      };
      let { area, wide } = sizeOf();
      if (wide < thin || area < 1e-6) return;
      const needed = neededAt(wide);
      for (const way of [1, -1]) {
        many = clip(poly, many, (_x, _y, off) => needed - way * off, other);
        [poly, other] = [other, poly];
        if (many < 3) return;
      }
      ({ area, wide } = sizeOf());
      if (wide < thin || area < 1e-6) return;
      let [x, y, gap] = [0, 0, Infinity];
      for (let c = 0; c < many; c++) {
        x += poly[c * 3] / many;
        y += poly[c * 3 + 1] / many;
        gap = Math.min(gap, Math.abs(poly[c * 3 + 2]));
      }
      const at = [0, 0, 0],
        rest = 3 - u - v;
      at[u] = x;
      at[v] = y;
      at[rest] = (across - [nx, ny, nz][u] * x - [nx, ny, nz][v] * y) / [nx, ny, nz][rest];
      const key = `${Math.min(owners[i], owners[k])}|${Math.max(owners[i], owners[k])}|${Math.round(nx * 20)}|${Math.round(ny * 20)}|${Math.round(nz * 20)}|${Math.round(across * 50)}`,
        pair = found.get(key) ?? { i, k, area: 0, largest: 0, gap: Infinity, places: 0, spots: [], low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] }; // prettier-ignore
      for (let c = 0; c < many; c++) {
        const point = [0, 0, 0];
        point[u] = poly[c * 3];
        point[v] = poly[c * 3 + 1];
        point[rest] = (across - [nx, ny, nz][u] * point[u] - [nx, ny, nz][v] * point[v]) / [nx, ny, nz][rest];
        for (let axis = 0; axis < 3; axis++) {
          pair.low[axis] = Math.min(pair.low[axis], point[axis]);
          pair.high[axis] = Math.max(pair.high[axis], point[axis]);
        }
      }
      pair.area += area;
      pair.places++;
      pair.gap = Math.min(pair.gap, gap);
      if (area > pair.largest) {
        pair.largest = area;
        pair.wide = wide;
        Object.assign(pair, { i, k, at });
        pair.spots.unshift(at);
        pair.spots.length = Math.min(pair.spots.length, 4);
      }
      found.set(key, pair);
    }

    const visitLike = gridOf(
        i => wayOf(planes[i * 4], planes[i * 4 + 1], planes[i * 4 + 2]),
        i => meets[i],
      ),
      hasDouble = bodies.some(({ isDouble }) => isDouble); // else two back to back are never seen together
    const waysAt = new Map(sorted.map(level => [level, new Set()]));
    for (let i = 0; i < count; i++) if (meets[i]) waysAt.get(levels[i]).add(wayOf(planes[i * 4], planes[i * 4 + 1], planes[i * 4 + 2]));
    for (let i = 0; i < count; i++) {
      if (!meets[i]) continue;
      const [x, y, z] = [planes[i * 4], planes[i * 4 + 1], planes[i * 4 + 2]],
        ways = waysNear(x, y, z, []),
        hold = k => {
          if (k === i || seen[k] === i || (levels[k] === levels[i] && k < i)) return;
          seen[k] = i;
          meet(i, k);
        };
      if (hasDouble) waysNear(-x, -y, -z, ways);
      for (const level of sorted) {
        if (level < levels[i]) continue;
        const has = waysAt.get(level);
        for (const way of ways) if (has.has(way)) cellsOf(i, level, (cx, cy, cz) => visitLike(level, cx, cy, cz, way, hold));
      }
    }
    if (!found.size) return [];
    const visitCell = gridOf(
      () => 0,
      () => true,
    );

    // Whether one sees out from a point before a face, at least one way: not from inside a block, nor from close behind another face.
    const tried = new Int32Array(count).fill(-1);
    let turn = 0;
    function looksOut([px, py, pz], [nx, ny, nz], own) {
      const level = Math.abs(ny) < 0.9 ? [-nz, 0, nx] : [1, 0, 0],
        long = Math.hypot(...level),
        [sx, sy, sz] = level.map(value => value / long),
        [tx, ty, tz] = [ny * sz - nz * sy, nz * sx - nx * sz, nx * sy - ny * sx],
        start = [px - nx * widest * 1.5, py - ny * widest * 1.5, pz - nz * widest * 1.5]; // from a hair behind, or what lies on the very face would not hide it
      for (const [out, side, up] of [
        [1, 0, 0],
        [0.5, 0.86, 0],
        [0.5, -0.86, 0],
        [0.5, 0, 0.86],
        [0.5, 0, -0.86],
        [0.2, 0.7, 0.7],
        [0.2, -0.7, 0.7],
        [0.2, 0.7, -0.7],
        [0.2, -0.7, -0.7],
      ]) {
        // prettier-ignore
        const way = [nx * out + sx * side + tx * up, ny * out + sy * side + ty * up, nz * out + sz * side + tz * up];
        let [nearest, isBack] = [LOOKS_OUT, false];
        turn++;
        for (const level of sorted) {
          const cell = 2 ** level,
            stride = Math.max(cell * 0.4, 0.05);
          let last = '';
          for (let along = 0; along <= LOOKS_OUT; along += stride) {
            const [x, y, z] = start.map((value, c) => Math.floor((value + way[c] * along) / cell)),
              name = `${x},${y},${z}`;
            if (name === last) continue;
            last = name;
            visitCell(level, x, y, z, 0, k => {
              if (tried[k] === turn || own.includes(k)) return;
              tried[k] = turn;
              const plane = k * 4,
                down = planes[plane] * way[0] + planes[plane + 1] * way[1] + planes[plane + 2] * way[2];
              if (Math.abs(down) < 1e-6) return;
              const far =
                (planes[plane + 3] - planes[plane] * start[0] - planes[plane + 1] * start[1] - planes[plane + 2] * start[2]) / down;
              if (far < 0 || far >= nearest) return;
              // what looks the same way in the same plane hides nothing
              if (planes[plane] * nx + planes[plane + 1] * ny + planes[plane + 2] * nz > 0.99 && Math.abs(planes[plane] * px + planes[plane + 1] * py + planes[plane + 2] * pz - planes[plane + 3]) < widest * 1.5) return; // prettier-ignore
              const point = start.map((value, c) => value + way[c] * far);
              for (let c = 0; c < 3; c++) {
                const a = k * 9 + c * 3,
                  b = k * 9 + ((c + 1) % 3) * 3,
                  e = [corners[b] - corners[a], corners[b + 1] - corners[a + 1], corners[b + 2] - corners[a + 2]],
                  q = [point[0] - corners[a], point[1] - corners[a + 1], point[2] - corners[a + 2]];
                if (
                  planes[plane] * (e[1] * q[2] - e[2] * q[1]) +
                    planes[plane + 1] * (e[2] * q[0] - e[0] * q[2]) +
                    planes[plane + 2] * (e[0] * q[1] - e[1] * q[0]) <
                  0
                )
                  return;
              }
              const { stuff, isDouble } = bodies[owners[k]];
              if (stuff === 'clear' || stuff === 'tinted') return; // one sees through it
              nearest = far;
              isBack = down > 0 && !isDouble;
            });
          }
        }
        if (nearest >= LOOKS_OUT || (!isBack && nearest * out > HIDES)) return true;
      }
      return false;
    }

    return [...found.values()]
      .filter(({ area, wide }) => area >= least && wide >= thin)
      .filter(({ i, k, spots }) => {
        const normal = [planes[i * 4], planes[i * 4 + 1], planes[i * 4 + 2]],
          ways = [bodies[owners[i]], bodies[owners[k]]].every(({ isDouble }) => isDouble) ? [1, -1] : bodies[owners[i]].isDouble ? [Math.sign(normal.reduce((sum, value, c) => sum + value * planes[k * 4 + c], 0))] : [1]; // prettier-ignore
        return spots.some(at => ways.some(way => looksOut(at, normal.map(value => value * way), [i, k]))); // prettier-ignore
      })
      .sort((a, b) => b.area - a.area)
      .map(({ i, k, at, area, gap, wide, places, low: from, high: to }) => ({
        bodies: [i, k].map(each => bodies[owners[each]].name),
        stuffs: [i, k].map(each => bodies[owners[each]].stuff),
        lights: [i, k].map(each => bodies[owners[each]].light),
        colours: [i, k].map(each => looks[each]),
        normal: [planes[i * 4], planes[i * 4 + 1], planes[i * 4 + 2]],
        ...{ at, area, gap, wide, places, from, to },
      }));
  }

  return {
    add,
    find,
    get triangles() {
      return count;
    },
  };
}
