/**
 * A street that climbs its hill in long low steps: paved treads, each held at its front by a row of dressed stones that feet have rounded. A tread is level
 * along the street and leans across it as the hill does, so the doors on both sides stay at its height. Worker-safe.
 *
 * ```js
 * import { steppedStreet } from 'roamwright/geometry/towns/stepped-street.js';
 *
 * const { treads, stones, decks } = steppedStreet({ line: [[0, 0], [2, 30], [0, 60]], width: 4, riser: 0.15 }, (x, z) => z * 0.12);
 * decks.length; // the treads, as `createDeckSurface` takes them: how high one stands on the street
 * ```
 *
 * A row of `createWorld`'s `roads` with a `riser` is laid so.
 *
 * @level part
 * @need a street or a lane of an old town that climbs in long low steps with worn stones at their edges
 * @cost some 80 triangles a step of a street four metres wide
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { spacedCurve } from '../../math/plane/curve.js';

/** How such a street is built: metres. */
export const STEPPED_STREET = Object.freeze({
  riser: 0.15, // how high a step is, about
  tread: 3.4, // how deep at the most, where the hill is nearly level
  least: 0.3, // and at the least, where it is steep
  over: 0.025, // how far a tread's back lies over the ground
  shade: Object.freeze({ deep: 0.26, dark: 0.5 }), // at the foot of the next step up, where little sky is seen: how far out, and what is left of the light
  stone: Object.freeze({ long: [0.42, 0.95], deep: [0.26, 0.38], worn: 0.035, joint: 0.012, out: 0.02, proud: 0.012 }), // the stones at its edge
});

const SPACING = 0.25, // metres between two points where a step may begin
  SUNK = 0.12, // how far its sides go into the ground
  LOOKED_AT = [-1, -0.5, 0, 0.5, 1], // shares of the half width where the ground is looked at
  TONES = [0.8, 1.16]; // of its stones, one lighter, one darker

// Triangles with a normal and a tone each, no corner shared: every edge of a stone is an edge.
function createFaces() {
  const position = [],
    normal = [],
    tone = [];
  return {
    // four points round a face, against the clock for whoever sees it
    quad(points, share = 1) {
      const [a, b, c] = points,
        [u, v] = [b, c].map(p => p.map((value, i) => value - a[i])),
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        long = Math.hypot(...n) || 1;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        position.push(...points[i]);
        normal.push(n[0] / long, n[1] / long, n[2] / long);
        tone.push(share[i] ?? share);
      }
    },
    arrays: () => ({ position: new Float32Array(position), normal: new Float32Array(normal), tone: new Float32Array(tone) }),
  };
}

// Where a step begins and ends: points of the line, each as far on as the ground takes to climb a riser.
function stationsOf(line, ground, { riser, tread, least }) {
  const stations = [0];
  let [from, gone] = [ground(...line[0]), 0];
  for (let i = 1; i < line.length - 1; i++) {
    gone += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    const height = ground(...line[i]);
    if (gone < least || (Math.abs(height - from) < riser && gone < tread)) continue;
    stations.push(i);
    [from, gone] = [height, 0];
  }
  if (gone < least && stations.length > 1) stations.pop(); // what is left over is no step of its own
  return [...stations, line.length - 1];
}

/**
 * @param {object} way
 * @param {number[][]} way.line Its points in order, `[[x, z], ...]`, metres.
 * @param {number} way.width From side to side, metres.
 * @param {number} [way.riser] How high a step is, about. @param {number} [way.tread] How deep at the most. @param {number} [way.least] And at the least.
 * @param {number} [way.over] How far the back of a tread lies over the ground. @param {{ deep: number, dark: number }} [way.shade] The shade at a step's foot. @param {object} [way.stone] The stones at the edges, over {@link STEPPED_STREET}'s.
 * @param {number} [way.seed=1]
 * @param {(x: number, z: number) => number} ground The land's height, metres.
 * @returns {{ treads: { position: Float32Array, normal: Float32Array, tone: Float32Array }, stones: { position: Float32Array, normal: Float32Array, tone: Float32Array },
 *   decks: { x: number, z: number, hx: number, hz: number, y: number, k: number, c: number, s: number }[] }} Triangles, three corners each: the paving with
 *   its sides, and the stones at the edges, `tone` how light each is; `decks` as `createDeckSurface` takes them.
 */
export function steppedStreet({ line: points, width, seed = 1, stone, ...own }, ground) {
  const told = { ...STEPPED_STREET, ...own, shade: { ...STEPPED_STREET.shade, ...own.shade } },
    { long, deep, worn, joint, out, proud } = { ...STEPPED_STREET.stone, ...stone },
    chance = mulberry32(seed),
    between = ([least, most]) => least + (most - least) * chance(),
    line = spacedCurve(points, SPACING),
    stations = stationsOf(line, ground, told),
    half = width / 2,
    [treads, stones, decks] = [createFaces(), createFaces(), []],
    // the street's way at each station, and the way across it
    ways = stations.map(i => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
        run = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { at: line[i], on: [(b[0] - a[0]) / run, (b[1] - a[1]) / run] };
    }),
    // a point by a station: so far across, so far on, so high
    spot = ({ at: [x, z], on: [dx, dz] }, off, ahead, y) => [x - dz * off + dx * ahead, y, z + dx * off + dz * ahead];

  for (let i = 0; i + 1 < ways.length; i++) {
    const [start, end] = [ways[i], ways[i + 1]],
      [dx, dz] = [end.at[0] - start.at[0], end.at[1] - start.at[1]],
      run = Math.hypot(dx, dz) || 1,
      middle = { at: [(start.at[0] + end.at[0]) / 2, (start.at[1] + end.at[1]) / 2], on: [dx / run, dz / run] },
      heightBy = (way, off) => {
        const [x, , z] = spot(way, off, 0, 0);
        return ground(x, z);
      },
      lean = (heightBy(middle, half) - heightBy(middle, -half)) / width;
    let y = -Infinity;
    for (const way of [start, middle, end])
      for (const share of LOOKED_AT) y = Math.max(y, heightBy(way, share * half) - lean * share * half);
    const bend = (Math.abs(start.on[0] * end.on[1] - start.on[1] * end.on[0]) * half) / 2; // on the outer side of a bend two treads part
    decks.push({
      x: middle.at[0],
      z: middle.at[1],
      hx: run / 2 + bend,
      hz: half,
      y: y + told.over,
      k: lean,
      c: middle.on[0],
      s: -middle.on[1],
    });
  }
  const heightOf = ({ y, k }, off) => y + k * off;

  decks.forEach((deck, i) => {
    const [start, end] = [ways[i], ways[i + 1]],
      top = (way, off) => spot(way, off, 0, heightOf(deck, off)),
      under = (way, off) => {
        const [x, , z] = spot(way, off, 0, 0);
        return [x, Math.min(ground(x, z), heightOf(deck, off)) - SUNK, z];
      };
    // where the next step rises from it, the paving darkens towards its foot
    const rises = [decks[i - 1], decks[i + 1]].map(next => !!next && next.y > deck.y),
      run = deck.hx * 2,
      reach = Math.min(told.shade.deep, run / 3) / run,
      cuts = [0, ...(rises[0] ? [reach] : []), ...(rises[1] ? [1 - reach] : []), 1],
      lightAt = share => ((rises[0] && share === 0) || (rises[1] && share === 1) ? told.shade.dark : 1),
      across = (share, off) => top(start, off).map((value, k) => value + (top(end, off)[k] - value) * share);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [from, to] = [cuts[k], cuts[k + 1]],
        [near, far] = [lightAt(from), lightAt(to)];
      treads.quad([across(from, -half), across(from, half), across(to, half), across(to, -half)], [near, near, far, far]);
    }
    treads.quad([under(start, half), under(end, half), top(end, half), top(start, half)]);
    treads.quad([under(end, -half), under(start, -half), top(start, -half), top(end, -half)]);
  });

  // an edge between two treads, or a tread and the ground at an end: the higher holds its stones there
  ways.forEach((way, i) => {
    const [before, after] = [decks[i - 1], decks[i]],
      isUp = !before || (after && after.y > before.y),
      [high, low] = isUp ? [after, before] : [before, after],
      back = isUp ? 1 : -1, // the way to the tread's own back
      foot = off => {
        const [x, , z] = spot(way, off, 0, 0);
        return Math.min(low ? heightOf(low, off) : Infinity, ground(x, z), heightOf(high, off)) - SUNK / 2;
      },
      // along the edge from the left of whoever stands before it, so that each face looks at them
      side = back;
    for (let at = -half; at < half - 0.05; ) {
      let end = at + between(long);
      if (half - end < long[0]) end = half;
      const [l, r] = [at + joint / 2, end - joint / 2].map(value => value * side),
        thick = Math.min(between(deep), told.least),
        lift = proud * (0.4 + chance()),
        share = between(TONES),
        round = worn * (0.7 + 0.6 * chance()),
        point = (off, ahead, up) => spot(way, off, ahead * back, up),
        topAt = off => heightOf(high, off) + lift,
        [front, inner] = [-out * (0.5 + chance()), thick],
        ring = off => [point(off, front, foot(off)), point(off, front, topAt(off) - round), point(off, front + round, topAt(off)), point(off, inner, topAt(off)), point(off, inner, foot(off))]; // prettier-ignore
      const [left, right] = [ring(l), ring(r)];
      for (let k = 0; k < 3; k++) stones.quad([left[k], right[k], right[k + 1], left[k + 1]], share * (k === 1 ? 1.08 : 1)); // its front, its worn edge, its top
      stones.quad([left[3], right[3], right[4], left[4]], share * 0.8);
      stones.quad([left[4], left[0], left[1], left[3]], share * 0.8);
      stones.quad([right[0], right[4], right[3], right[1]], share * 0.8);
      at = end;
    }
  });
  return { treads: treads.arrays(), stones: stones.arrays(), decks };
}
