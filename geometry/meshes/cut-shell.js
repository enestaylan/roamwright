/**
 * A smooth shell that is cut along lines, as sheet metal is: a grid laid on a cube is carried by a function to the form of a thing, made
 * finer where an outline runs and cut along it, so that every pane, lamp and gap has an edge as sharp as its outline while the light still
 * runs over the whole as over one skin. Half of it is held; the other half is its mirror. Worker-safe.
 *
 * ```js
 * const place = ([across, up, back], out) => Object.assign(out, { x: across * 0.8, y: 0.8 + up * 0.5, s: 2 + back * 2 });
 * const line = [-1, -0.5, 0, 0.5, 1];
 * const shell = createCutShell({ place, nodes: [[0, 0.5, 1], line, line], sides: ['side', 'top', 'front', 'rear'] });
 * const wheel = p => Math.hypot(p.s - 1, p.y - 0.4) - 0.3; // metres from the edge of the wheel's opening
 * const PAINT = { face: 0 };
 * shell.cut(wheel, 0.05);
 * shell.emit(new VehicleMesh(), p => (wheel(p) < 0 ? null : PAINT), { lay: ({ x, y, s }, half) => [x * half, y, s] });
 * ```
 *
 * @level matter
 * @need a car's or a machine's body of smooth sheet metal, with doors and windows cut into it
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';

/** The sides of the cube: which of a corner's three numbers stands still on it, and where. */
const SIDES = Object.freeze({
  side: [0, 1],
  under: [1, -1],
  top: [1, 1],
  front: [2, -1],
  rear: [2, 1],
});

const STEP = 0.0016, // metres to either hand by which the slope of the shell is felt
  SNAP = 0.03, // a cut that passes a corner by less than this share of an edge goes through the corner
  BENT = 0.16, // the shortest edge halved where an outline bends, in shares of the longest beside a straight run
  GIVE = 0.012, // how far an outline may bend away over an edge, in the same shares
  ROUNDS = 6; // times the grid may be halved

/**
 * A place on the shell.
 * @typedef {object} ShellPoint
 * @property {number} x Metres from the middle, never below 0.
 * @property {number} y Metres over the ground.
 * @property {number} s Metres behind the front.
 * @property {number[]} at Where on the cube it lies: across 0 to 1, up and back -1 to 1.
 * @property {number[]} [n] The way out of the shell there, once asked for.
 */

/**
 * Where a grid's lines run along one direction: `flat` between the roundings, and close together in them.
 *
 * @param {number[]} flat Places between the roundings, metres from the middle, in order.
 * @param {number} half How far from the middle the edge is, metres.
 * @param {number} round How broad the rounding of the edge is, metres.
 * @param {number} pieces Pieces in half a rounding; 0 leaves one edge, cut off.
 * @returns {number[]} The lines, in shares of `half`.
 */
export function roundedNodes(flat, half, round, pieces) {
  const inner = half - round,
    kept = flat.filter(v => Math.abs(v) < inner - round * 0.15),
    corner = pieces ? Array.from({ length: pieces + 1 }, (_, i) => (inner + round * Math.tan((Math.PI / 4) * (i / pieces))) / half) : [1],
    low = flat[0] < 0 ? corner.toReversed().map(v => -v) : [];
  return [...low, ...kept.map(v => v / half), ...corner];
}

/**
 * Carries a place on the cube to a box with rounded edges, 0 to 1 or -1 to 1 each way.
 *
 * @param {number[]} at The place on the cube.
 * @param {number[]} half Half the box's size each way, metres.
 * @param {number[]} round Its edges' roundings each way, metres.
 * @param {number[]} out Takes the result.
 * @returns {number[]} `out`.
 */
export function roundCube(at, half, round, out) {
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    const far = at[k] * half[k],
      inner = half[k] - round[k],
      over = far > inner ? far - inner : far < -inner ? far + inner : 0;
    out[k] = over / round[k];
    sum += out[k] * out[k];
  }
  const pull = sum > 0 ? 1 / Math.sqrt(sum) : 0;
  for (let k = 0; k < 3; k++) {
    const far = at[k] * half[k],
      inner = half[k] - round[k];
    out[k] = (Math.max(-inner, Math.min(inner, far)) + out[k] * pull * round[k]) / half[k];
  }
  return out;
}

/**
 * Makes a shell.
 *
 * @param {object} o
 * @param {(at: number[], out: { x: number, y: number, s: number }) => void} o.place Carries a place on the cube to the thing's form.
 * @param {number[][]} o.nodes The grid's lines across (0 to 1), up and back (-1 to 1).
 * @param {string[]} o.sides Which sides of the cube it has: of `side`, `top`, `under`, `front` and `rear`.
 * @returns {{ points: ShellPoint[], count: () => number, point: (across: number, up: number, back: number) => ShellPoint, normal: (p: ShellPoint) => number[],
 *   find: (side: string, miss: (p: ShellPoint) => number[]) => ShellPoint, refine: Function, part: Function, cut: Function, emit: Function }}
 *   The shell; see each function.
 */
export function createCutShell({ place, nodes, sides }) {
  const points = [],
    corners = [], // three numbers a triangle
    faces = []; // which side of the cube a triangle lies on

  const pointAt = at => {
    const p = { x: 0, y: 0, s: 0, at, n: null };
    place(at, p);
    return p;
  };
  const add = at => points.push(pointAt(at)) - 1;

  // Counts the corners round so that the face looks out: the thing's front lies at -1 of a right-handed cube.
  function triangle(a, b, c, side) {
    const [axis, sign] = SIDES[side],
      [p, q, r] = [points[a].at, points[b].at, points[c].at],
      [u, v] = [(axis + 1) % 3, (axis + 2) % 3],
      turn = (q[u] - p[u]) * (r[v] - p[v]) - (q[v] - p[v]) * (r[u] - p[u]);
    if (Math.abs(turn) < 1e-14) return;
    if (turn * sign < 0) corners.push(a, b, c);
    else corners.push(a, c, b);
    faces.push(side);
  }

  const kept = new Map();
  const node = at => {
    const key = at.map(v => v.toFixed(7)).join();
    if (!kept.has(key)) kept.set(key, add(at));
    return kept.get(key);
  };
  for (const side of sides) {
    const [axis, sign] = SIDES[side],
      [u, v] = [(axis + 1) % 3, (axis + 2) % 3],
      grid = nodes[u].map(i =>
        nodes[v].map(j => {
          const at = [0, 0, 0];
          at[axis] = sign;
          at[u] = i;
          at[v] = j;
          return node(at);
        }),
      );
    for (let i = 0; i + 1 < grid.length; i++)
      for (let j = 0; j + 1 < grid[0].length; j++) {
        const [a, b, c, d] = [grid[i][j], grid[i + 1][j], grid[i][j + 1], grid[i + 1][j + 1]];
        // the shorter way across, so that a fold in the form is not bridged
        if (apart(points[a], points[d]) < apart(points[b], points[c])) (triangle(a, b, d, side), triangle(a, d, c, side));
        else (triangle(a, b, c, side), triangle(b, d, c, side));
      }
  }
  kept.clear();
  let longest = 0;
  for (let t = 0; t < corners.length; t += 3)
    for (let k = 0; k < 3; k++) longest = Math.max(longest, apart(points[corners[t + k]], points[corners[t + ((k + 1) % 3)]]));

  // The way out of the shell at a place, felt by small steps on the cube.
  function normal(spot) {
    if (spot.n) return spot.n;
    const axis = [0, 1, 2].reduce((best, k) => (Math.abs(spot.at[k]) > Math.abs(spot.at[best]) + 1e-9 ? k : best), 0),
      sign = Math.sign(spot.at[axis]) || 1,
      [u, v] = [(axis + 1) % 3, (axis + 2) % 3],
      along = k => {
        const [low, high] = [[...spot.at], [...spot.at]];
        // how far a step on the cube goes on the thing
        high[k] += 1e-4 * (spot.at[k] > 0 ? -1 : 1);
        const one = pointAt(high),
          step = Math.min(0.2, (1e-4 * STEP) / Math.max(1e-7, apart(one, spot)));
        high[k] = Math.min(1, spot.at[k] + step);
        low[k] = Math.max(k === 0 ? 0 : -1, spot.at[k] - step);
        const [a, b] = [pointAt(low), pointAt(high)];
        return [b.x - a.x, b.y - a.y, a.s - b.s];
      },
      [e, f] = [along(u), along(v)],
      n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      long = Math.hypot(...n) || 1;
    spot.n = n.map(value => (value / long) * -sign);
    if (spot.at[0] === 0) {
      // on the middle line the two halves meet flush
      spot.n[0] = 0;
      const flat = Math.hypot(spot.n[1], spot.n[2]) || 1;
      spot.n = [0, spot.n[1] / flat, spot.n[2] / flat];
    }
    return spot.n;
  }

  const between = (a, b, t) => add(points[a].at.map((value, k) => lerp(value, points[b].at[k], t)));

  // Lays a triangle as it was.
  function keep(three, side) {
    corners.push(three[0], three[1], three[2]);
    faces.push(side);
  }

  // Halves edges, all triangles round them with them, as long as `middleOf` gives a place for one's middle. `idle` tells triangles that are
  // surely not meant.
  function halve(middleOf, idle) {
    let old = corners.splice(0),
      on = faces.splice(0);
    for (let round = 0; round < ROUNDS && on.length; round++) {
      const middles = new Map(),
        middle = (a, b) => {
          const key = a < b ? a * 1e6 + b : b * 1e6 + a;
          let m = middles.get(key);
          if (m === undefined) {
            const p = a < b ? middleOf(a, b) : middleOf(b, a);
            middles.set(key, (m = p ? points.push(p) - 1 : -1));
          }
          return m;
        };
      const [ahead, beside] = [[], []];
      for (let t = 0; t < on.length; t++) {
        const three = [old[t * 3], old[t * 3 + 1], old[t * 3 + 2]],
          mids = idle(three) ? null : [middle(three[0], three[1]), middle(three[1], three[2]), middle(three[2], three[0])];
        if (!mids || (mids[0] < 0 && mids[1] < 0 && mids[2] < 0)) keep(three, on[t]);
        else {
          // its pieces are looked at again in the next round
          const [from, first] = [corners.length, faces.length];
          divide(three, mids, on[t]);
          for (let i = from; i < corners.length; i++) ahead.push(corners[i]);
          for (let i = first; i < faces.length; i++) beside.push(faces[i]);
          corners.length = from;
          faces.length = first;
        }
      }
      [old, on] = [ahead, beside];
    }
    for (let t = 0; t < on.length; t++) keep([old[t * 3], old[t * 3 + 1], old[t * 3 + 2]], on[t]);
  }

  // Lays a triangle anew with a place on some of its edges: none where that is below 0.
  function divide(three, mids, side) {
    const many = mids.filter(m => m >= 0).length;
    if (many === 0) triangle(...three, side);
    else if (many === 3) {
      triangle(three[0], mids[0], mids[2], side);
      triangle(mids[0], three[1], mids[1], side);
      triangle(mids[2], mids[1], three[2], side);
      triangle(mids[0], mids[1], mids[2], side);
    } else {
      // turned so that the first edge has a place on it, and with two the last has none
      const first = many === 1 ? mids.findIndex(m => m >= 0) : (mids.findIndex(m => m < 0) + 1) % 3,
        [a, b, c] = [0, 1, 2].map(k => three[(first + k) % 3]),
        [m, n] = [mids[first], mids[(first + 1) % 3]];
      triangle(m, b, many === 1 ? c : n, side);
      if (many === 1) triangle(a, m, c, side);
      else if (apart(points[a], points[n]) < apart(points[m], points[c])) (triangle(a, m, n, side), triangle(a, n, c, side));
      else (triangle(a, m, c, side), triangle(m, n, c, side));
    }
  }

  const middleOf = (a, b) => pointAt(points[a].at.map((value, k) => (value + points[b].at[k]) / 2));

  /**
   * Halves the edges an outline may cross: until they are short where it bends, and hardly where it runs straight.
   * @param {(p: ShellPoint) => number} far Metres from a place to the outline, below 0 inside.
   * @param {number} fine The longest edge left beside a straight run of it, metres.
   */
  function refine(far, fine) {
    const reach = points.map(far),
      of = i => (reach[i] ??= far(points[i])),
      // no edge of the grid is this long
      away = i => Math.abs(of(i)) > longest;
    halve(
      (a, b) => {
        const long = apart(points[a], points[b]);
        if (long <= fine * BENT || Math.abs(of(a)) + Math.abs(of(b)) > long * 1.2) return null;
        const m = middleOf(a, b);
        return long > fine || Math.abs(far(m) - (of(a) + of(b)) / 2) > fine * GIVE ? m : null;
      },
      three => three.every(away),
    );
  }

  /**
   * Halves the edges that join two gaps without lying in one, so that a corner's mark tells the way to the nearest all along an edge.
   * @param {(p: ShellPoint) => number} gap Metres from a place to the nearest gap, 0 in one.
   */
  function part(gap) {
    const reach = [],
      of = i => (reach[i] ??= gap(points[i]));
    halve(
      (a, b) => {
        if (of(a) > 1e-3 || of(b) > 1e-3 || apart(points[a], points[b]) < 0.008) return null;
        const m = middleOf(a, b);
        return gap(m) > 2e-3 ? m : null;
      },
      three => three.filter(i => of(i) <= 1e-3).length < 2,
    );
  }

  /**
   * Cuts the shell along an outline: no triangle crosses it afterwards.
   * @param {(p: ShellPoint) => number} far Metres from a place to the outline, below 0 inside.
   * @param {number} [fine] The longest edge beside it, metres; the grid is left as it is if not said.
   * @param {(p: ShellPoint) => boolean} [ends] Whether the outline is there at a place of it: it is cut no farther than that.
   */
  function cut(far, fine, ends = undefined) {
    if (fine) refine(far, fine);
    const reach = points.map(far),
      crossings = new Map(),
      isOn = new Set();
    // where an edge crosses the outline; a crossing close to a corner goes through the corner
    const crossing = (start, end) => {
      if (start > end) return crossing(end, start);
      if (isOn.has(start) || isOn.has(end) || reach[start] * reach[end] >= 0) return -1;
      const key = start * 1e6 + end;
      if (!crossings.has(key)) {
        let [low, high] = [0, 1],
          t = reach[start] / (reach[start] - reach[end]);
        const at = [0, 0, 0],
          probe = { x: 0, y: 0, s: 0, at, n: null };
        for (let i = 0; i < 9; i++) {
          for (let k = 0; k < 3; k++) at[k] = lerp(points[start].at[k], points[end].at[k], t);
          place(at, probe);
          const here = far(probe);
          if (Math.abs(here) < 2e-5) break;
          if (here > 0 === reach[start] > 0) low = t;
          else high = t;
          t = (low + high) / 2;
        }
        if (ends && !ends(probe)) t = -1;
        crossings.set(key, t);
      }
      return crossings.get(key);
    };
    for (let i = 0; i < reach.length; i++) if (Math.abs(reach[i]) < 2e-5) isOn.add(i);
    const whole = t => {
      const [start, end, c] = [reach[corners[t]], reach[corners[t + 1]], reach[corners[t + 2]]];
      return (start > 0 && end > 0 && c > 0) || (start < 0 && end < 0 && c < 0);
    };
    if (reach.every(value => value > 0) || reach.every(value => value < 0)) return;
    for (let t = 0; t < corners.length; t += 3)
      for (let k = 0; k < 3 && !whole(t); k++) {
        const a = Math.min(corners[t + k], corners[t + ((k + 1) % 3)]),
          b = Math.max(corners[t + k], corners[t + ((k + 1) % 3)]),
          share = crossing(a, b);
        if (share < 0) continue;
        if (share < SNAP) isOn.add(a);
        else if (share > 1 - SNAP) isOn.add(b);
      }
    const made = new Map(),
      onEdge = (a, b) => {
        const share = crossing(a, b);
        if (share < 0) return -1;
        const [low, high] = a < b ? [a, b] : [b, a],
          key = low * 1e6 + high;
        if (!made.has(key)) made.set(key, between(low, high, share));
        return made.get(key);
      };
    const old = corners.splice(0),
      on = faces.splice(0);
    for (let t = 0; t < on.length; t++) {
      const three = [old[t * 3], old[t * 3 + 1], old[t * 3 + 2]],
        ends = three.map(i => reach[i]);
      if (ends.every(value => value > 0) || ends.every(value => value < 0)) keep(three, on[t]);
      else
        divide(
          three,
          three.map((a, k) => onEdge(a, three[(k + 1) % 3])),
          on[t],
        );
    }
  }

  /**
   * Finds a place of the shell by two measures.
   * @param {string} side The side of the cube it lies on.
   * @param {(p: ShellPoint) => number[]} miss How far a place is from what is wanted, by each of the two, metres.
   * @returns {ShellPoint} The place nearest to them on that side.
   */
  function find(side, miss) {
    const [axis, sign] = SIDES[side],
      free = [(axis + 1) % 3, (axis + 2) % 3],
      at = [0.5, 0, 0];
    at[axis] = sign;
    let found = pointAt(at);
    for (let round = 0; round < 24; round++) {
      const off = miss(found);
      if (Math.hypot(...off) < 1e-5) break;
      const slopes = free.map(k => {
          const near = [...found.at],
            step = found.at[k] > 0.5 ? -1e-3 : 1e-3; // inwards at the far end, never past the middle
          near[k] += step;
          return miss(pointAt(near)).map((value, i) => (value - off[i]) / step);
        }),
        whole = slopes[0][0] * slopes[1][1] - slopes[1][0] * slopes[0][1] || 1e-9,
        next = [...found.at];
      next[free[0]] -= (off[0] * slopes[1][1] - slopes[1][0] * off[1]) / whole;
      next[free[1]] -= (slopes[0][0] * off[1] - off[0] * slopes[0][1]) / whole;
      for (const k of free) next[k] = Math.max(k === 0 ? 0 : -1, Math.min(1, lerp(found.at[k], next[k], round < 3 ? 0.7 : 1)));
      found = pointAt(next);
    }
    return found;
  }

  /**
   * Hands the shell over, both halves of it.
   *
   * What a piece is, `pieceOf` tells by the middle of each triangle: `face` is what its corners are marked with, `sink` how many metres it
   * lies under the skin, `wall` what the step down to it is marked with (none if not said), `open` that it is left out, only its step is
   * laid; `way` the way it sinks, `[outward from the middle, up, ahead]`, if not straight into the skin; and `on` the mesh it goes to, if not the
   * one given.
   *
   * @param {import('../vehicles/vehicle-mesh.js').VehicleMesh} mesh What it is added to.
   * @param {(p: ShellPoint, side: string, half: 1 | -1) => { face: number, sink?: number, wall?: number, open?: boolean, way?: number[], on?: object } | null} pieceOf
   *   What the piece at a place is; null leaves it out. The same piece has to be the same object.
   * @param {object} [o]
   * @param {(p: ShellPoint, half: 1 | -1, face: number) => number[]} [o.mark] Three numbers of each corner's own, for the material.
   * @param {(p: ShellPoint, half: 1 | -1) => number[]} o.lay Where a place comes to lie: `[x, y, z]`.
   * @param {boolean} [o.uneven=false] Whether its two halves are cut into different pieces.
   */
  function emit(mesh, pieceOf, { mark, lay, uneven = false }) {
    // what each triangle is, and which two meet at each edge
    const sort = half => {
      const edges = new Map(),
        pieces = [];
      for (let t = 0; t < faces.length; t++) {
        const [i, j, k] = [corners[t * 3], corners[t * 3 + 1], corners[t * 3 + 2]],
          [p, q, r] = [points[i].at, points[j].at, points[k].at],
          piece = pieceOf(pointAt([(p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3]), faces[t], half);
        pieces.push(piece);
        for (const [a, b] of [
          [i, j],
          [j, k],
          [k, i],
        ]) {
          const key = a < b ? a * 1e6 + b : b * 1e6 + a,
            pair = edges.get(key);
          if (!pair) edges.set(key, [piece, a, b, null]);
          else if (pair[0] === piece) edges.delete(key);
          else pair[3] = piece;
        }
      }
      return { edges, pieces };
    };
    let sorted = sort(1);
    const sunk = (p, by, half, way) => {
      const n = normal(p),
        [x, y, z] = lay(p, half),
        [a, b, c] = way ?? [-n[0], -n[1], -n[2]];
      return [x + a * half * by, y + b * by, z + c * by];
    };
    for (const half of [1, -1]) {
      if (half < 0 && uneven) sorted = sort(-1);
      const { edges, pieces } = sorted,
        laid = new Map(),
        corner = (i, piece) => {
          let own = laid.get(piece);
          if (!own) laid.set(piece, (own = new Map()));
          if (!own.has(i)) {
            const p = points[i],
              n = normal(p);
            own.set(
              i,
              (piece.on ?? mesh).corner(
                sunk(p, piece.sink ?? 0, half, piece.way),
                [n[0] * half, n[1], n[2]],
                piece.face,
                mark ? mark(p, half, piece.face) : undefined,
              ),
            );
          }
          return own.get(i);
        };
      for (let t = 0; t < faces.length; t++) {
        const piece = pieces[t];
        if (!piece || piece.open) continue;
        const [a, b, c] = [0, 1, 2].map(k => corner(corners[t * 3 + k], piece)),
          { index } = piece.on ?? mesh;
        if (half > 0) index.push(a, b, c);
        else index.push(a, c, b);
      }
      // the steps between a piece and what lies deeper beside it
      for (const [one, a, b, other] of edges.values()) {
        if (!one || !other) continue;
        const [high, low] = (one.sink ?? 0) < (other.sink ?? 0) ? [one, other] : [other, one];
        if (low.wall === undefined || low.sink === high.sink) continue;
        const turned = low === one ? half : -half,
          [p, q] = turned > 0 ? [points[a], points[b]] : [points[b], points[a]],
          rows = [low.sink, high.open ? 0 : (high.sink ?? 0)].map(by => [q, p].map(o => sunk(o, by, half, low.way)));
        mesh.grid(rows, () => low.wall);
      }
    }
  }

  return { points, count: () => faces.length, point: (...at) => pointAt(at), normal, find, refine, part, cut, emit };
}

const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.s - q.s);
