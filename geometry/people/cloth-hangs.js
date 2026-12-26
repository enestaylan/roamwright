/**
 * Cloth that hangs from the fullest place above it. A garment moved onto somebody's own body (garment-fit.js) goes with every hollow of
 * it: in under a belly, into the small of the back, between the breasts. Cloth does none of that. It is drawn taut from what holds it
 * out and falls from there. Here the trunk of a garment is measured by angle and height, a taut form is drawn over that, and each of
 * its points goes out by as much as the two differ there: the folds it has stay as they are.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';

const TAU = Math.PI * 2,
  AXIS = -0.012, // the middle of the trunk lies so far before the body's
  ROUND = 64, // the ways round it is measured in
  STEP = 0.014, // metres between two heights
  SPANS = 9, // how many ways to each side cloth is drawn taut across
  FRONT = [0.45, 1.35], // radians from straight before to where what is before someone passes into their side
  EVENED = 2, // times the way out is evened over its neighbours
  // The folds cloth falls in where it has room: how many go round, how they lean on their way down, and how deep each is of them all.
  FALLS = [
    [5, 1.3, 0.4],
    [8, -2.1, 0.35],
    [11, 2.6, 0.25],
  ],
  FOLD = 0.009, // metres a fold goes in at most: what lies deeper, as a crease under an arm that was hung with it down, is drawn out so far
  ROOM = 0.03; // metres clear of what is under it, where cloth falls in the whole of its folds

/**
 * How far out each point of a garment's trunk goes for it to hang.
 *
 * @param {ArrayLike<number>} at Its points on the wearer, three numbers each.
 * @param {function(number): number} share How much of a point hangs with the trunk: 0 on a sleeve or over the shoulders, 1 below them.
 * @param {object} o
 * @param {number} o.lean How far cloth comes in again on its way down, metres to a metre: little if it is cut straight.
 * @param {number} [o.flanks=o.lean] The same at the sides and behind, where nothing holds it out under a belly and it goes in to the hips.
 * @param {number} [o.deep=0] How deep the folds are that it falls in on its way down, metres.
 * @param {number} [o.turn=0] What their places are drawn from, so that no two garments fall alike.
 * @param {number} [o.span=0.75] How far it is taut across a hollow between two full places beside one another: 0 not at all, 1 wholly.
 * @returns {Float32Array} For each point, metres away from the trunk's upright middle.
 */
export function hangsOut(at, share, { lean, flanks = lean, deep = 0, turn = 0, span = 0.75 }) {
  const count = at.length / 3,
    out = new Float32Array(count);
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < count; i++)
    if (share(i) > 0) {
      low = Math.min(low, at[i * 3 + 1]);
      high = Math.max(high, at[i * 3 + 1]);
    }
  if (!(high > low)) return out;
  const rows = Math.ceil((high - low) / STEP) + 1,
    lies = new Float64Array(rows * ROUND),
    placeOf = i => [(Math.atan2(at[i * 3], at[i * 3 + 2] - AXIS) / TAU + 1) * ROUND, (high - at[i * 3 + 1]) / STEP];
  for (let i = 0; i < count; i++) {
    if (!(share(i) > 0)) continue;
    const [a, r] = placeOf(i),
      far = Math.hypot(at[i * 3], at[i * 3 + 2] - AXIS);
    for (const row of [Math.floor(r), Math.ceil(r)])
      for (const way of [Math.floor(a), Math.ceil(a)]) {
        const q = Math.min(rows - 1, row) * ROUND + (way % ROUND);
        lies[q] = Math.max(lies[q], far);
      }
  }
  closeGaps(lies, rows);
  const taut = Float64Array.from(lies),
    comesIn = Float64Array.from({ length: ROUND }, (_, way) => {
      const fromFront = (Math.min(way, ROUND - way) / ROUND) * TAU;
      return STEP * lerp(lean, flanks, sstep(FRONT[0], FRONT[1], fromFront));
    });
  for (let row = 0; row < rows; row++) {
    if (row)
      for (let way = 0; way < ROUND; way++) {
        const q = row * ROUND + way;
        taut[q] = Math.max(taut[q], taut[q - ROUND] - comesIn[way]);
      }
    drawnAcross(taut, row, span);
  }
  let moves = taut.map((v, q) => v - lies[q]);
  if (deep)
    moves = moves.map((free, q) => {
      const [row, way] = [Math.floor(q / ROUND), ((q % ROUND) / ROUND) * TAU],
        fallen = (row / rows) ** 1.3;
      return free + deep * fallen * lerp(0.35, 1, sstep(0, ROOM, free)) * foldAt(way, row * STEP, turn);
    });
  for (let round = 0; round < EVENED; round++) moves = evened(moves, rows);
  for (let i = 0; i < count; i++) {
    const k = share(i);
    if (!(k > 0)) continue;
    const [a, r] = placeOf(i),
      [way, row] = [Math.floor(a), Math.min(rows - 2, Math.floor(r))],
      [u, v] = [a - way, r - row],
      on = (of, dr, da) => of[(row + dr) * ROUND + ((way + da) % ROUND)],
      between = of => lerp(lerp(on(of, 0, 0), on(of, 0, 1), u), lerp(on(of, 1, 0), on(of, 1, 1), u), v),
      move = between(moves),
      crease = between(taut) - Math.hypot(at[i * 3], at[i * 3 + 2] - AXIS) - move;
    out[i] = k * (move + Math.max(0, crease - FOLD));
  }
  return out;
}

// Folds as cloth has them: broad and round where they stand out, narrow where they go in; never under 0.
function foldAt(way, down, turn) {
  let sum = 0;
  FALLS.forEach(([times, leans, share], k) => (sum += share * Math.sin(times * way + leans * down + turn * (k + 1.7))));
  return 0.5 + 0.5 * Math.sign(sum) * Math.abs(sum) ** 0.8;
}

// Where no point lies, as in an open front, the form goes on from what is to either side of it.
function closeGaps(lies, rows) {
  for (let row = 0; row < rows; row++) {
    const line = lies.subarray(row * ROUND, (row + 1) * ROUND),
      full = [];
    for (let way = 0; way < ROUND; way++) if (line[way]) full.push(way);
    if (!full.length) {
      if (row) line.set(lies.subarray((row - 1) * ROUND, row * ROUND));
      continue;
    }
    full.forEach((from, k) => {
      const to = k + 1 < full.length ? full[k + 1] : full[0] + ROUND;
      for (let way = from + 1; way < to; way++) line[way % ROUND] = lerp(line[from], line[to % ROUND], (way - from) / (to - from));
    });
  }
}

// Draws one height of the form taut from each full place to the next: a straight line from one to another, seen from the middle.
function drawnAcross(taut, row, span) {
  if (!span) return;
  const line = taut.slice(row * ROUND, (row + 1) * ROUND);
  for (let way = 0; way < ROUND; way++) {
    let far = line[way];
    for (let k = 1; k <= SPANS; k++) {
      const [a, b] = [line[(way + k) % ROUND], line[(way + ROUND - k) % ROUND]];
      far = Math.max(far, (2 * a * b * Math.cos((k / ROUND) * TAU)) / (a + b));
    }
    taut[row * ROUND + way] = lerp(line[way], far, span);
  }
}

function evened(moves, rows) {
  const out = new Float64Array(moves.length);
  for (let row = 0; row < rows; row++)
    for (let way = 0; way < ROUND; way++) {
      const [up, down] = [Math.max(0, row - 1) * ROUND, Math.min(rows - 1, row + 1) * ROUND],
        [left, right] = [(way + ROUND - 1) % ROUND, (way + 1) % ROUND],
        own = row * ROUND;
      out[own + way] = (2 * moves[own + way] + moves[up + way] + moves[down + way] + moves[own + left] + moves[own + right]) / 6;
    }
  return out;
}

/**
 * How much of a point of a top hangs, by its height: nothing over the shoulders, where it lies, and nothing at a hem that is held.
 *
 * @param {number} y The point's height on the sculpted body.
 * @param {number} hem The garment's own.
 * @param {number} held How firmly it is held there: 0 it falls free, 1 it is tucked in or drawn close.
 * @returns {number} 0 to 1.
 */
export const hangsAt = (y, hem, held) => sstep(1.41, 1.29, y) * lerp(1, sstep(hem, hem + 0.09, y), held);
