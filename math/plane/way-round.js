/**
 * The shortest way over open ground round what stands on it: straight on where nothing is between, else past the edges of the round things in the way, as somebody goes who walks round a table and
 * not over it. Pure, worker-safe.
 *
 * ```js
 * import { wayRound } from 'roamwright/math/plane/way-round.js';
 *
 * const table = [{ x: -0.4, z: 0, r: 0.6 }, { x: 0.4, z: 0, r: 0.6 }];
 * wayRound([0, 2], [0, -2], table); // about one of its ends: [[-1.05, 0.27], [-1.05, -0.27], [0, -2]]
 * wayRound([3, 2], [3, -2], table); // [[3, -2]]
 * ```
 *
 * @level part
 * @need a way on foot across a square or a room round the tables, stands and trees that are in it
 * @module
 */
const SIDES = 8, // places about each round thing that a way may go by
  CLEAR = 0.05; // metres outside it

/**
 * @param {number[]} from `[x, z]`, metres. @param {number[]} to The same.
 * @param {readonly { x: number, z: number, r: number }[]} rounds What stands between or beside them. One that holds an end of the way is as small as leaves that end free.
 * @param {(a: number[], b: number[]) => boolean} [isOpen] Whether the ground lets one go straight from one place to another: no wall, no brink. Asked only of a way that has to bend.
 * @returns {number[][]} The places one goes by, `to` the last; `[to]` alone where the straight way is free, and also where there is none.
 */
export function wayRound(from, to, rounds, isOpen = () => true) {
  const met = roundsBetween(from, to, rounds);
  if (met.isClear(from, to)) return [to];
  const places = [from, to, ...placesBeside(met)],
    { length } = places,
    seen = nobodyAsked(length * length); // of two places: 1 one sees the other, -1 not, 0 nobody asked
  const sees = (a, b) => {
    const at = a < b ? a * length + b : b * length + a;
    seen[at] ||= met.isClear(places[a], places[b]) && isOpen(places[a], places[b]) ? 1 : -1;
    return seen[at] > 0;
  };
  const left = places.map(([x, z]) => Math.hypot(x - to[0], z - to[1])),
    gone = new Float64Array(length),
    before = new Int32Array(length).fill(-1),
    isDone = new Uint8Array(length),
    lines = nearestFirst(),
    isShutIn = floodFrom(1, isDone, sees);
  // Whether the round thing that a place lies beside is itself in the way of a line from there, `off` long: known at once for more than half of all lines.
  function isBehindOwn([, , ux, uz, near, straight], dx, dz, off) {
    return ux !== undefined && off > near && dx * ux + dz * uz < -straight * off;
  }
  // The nearest first, by how far one has gone and has yet to go. Whether a line is free is asked when its turn comes: most never have one.
  function goOnFrom(here) {
    isDone[here] = 1;
    for (let n = 1; n < length; n++) {
      if (isDone[n]) continue;
      const [dx, dz] = [places[n][0] - places[here][0], places[n][1] - places[here][1]],
        off = Math.hypot(dx, dz);
      if (isBehindOwn(places[here], dx, dz, off) || isBehindOwn(places[n], -dx, -dz, off)) continue;
      const far = gone[here] + off;
      lines.add(far + left[n], here * length + n);
    }
  }
  goOnFrom(0);
  for (;;) {
    const line = lines.take();
    if (line === undefined) return [to];
    const n = line % length,
      here = (line - n) / length;
    if (isDone[n] || !sees(here, n)) continue;
    gone[n] = gone[here] + Math.hypot(places[n][0] - places[here][0], places[n][1] - places[here][1]);
    before[n] = here;
    if (n === 1) break;
    if (isShutIn()) return [to]; // (else a goal with no way to it would cost every line there is)
    goOnFrom(n);
  }
  const way = [];
  for (let n = 1; n > 0; n = before[n]) way.unshift([places[n][0], places[n][1]]);
  return way;
}

// One list for all ways, for a town lays thousands: as long as the longest needed.
let askedOf = new Int8Array(0);
function nobodyAsked(length) {
  if (askedOf.length < length) askedOf = new Int8Array(length);
  else askedOf.fill(0, 0, length);
  return askedOf;
}

// The round things, as numbers side by side, for they are gone through for every line.
function roundsBetween(from, to, rounds) {
  const { length } = rounds,
    [x, z, radius] = [new Float64Array(length), new Float64Array(length), new Float64Array(length)];
  rounds.forEach((round, i) => {
    x[i] = round.x;
    z[i] = round.z;
    radius[i] = Math.max(
      0,
      Math.min(round.r, Math.hypot(from[0] - round.x, from[1] - round.z) - 1e-3, Math.hypot(to[0] - round.x, to[1] - round.z) - 1e-3),
    );
  });
  let last = 0; // the one that was in the way last: it is in the way of the next line too, more often than any other
  function isIn(i, ax, az, dx, dz, long) {
    const share = Math.max(0, Math.min(1, ((x[i] - ax) * dx + (z[i] - az) * dz) / long)),
      offX = ax + dx * share - x[i],
      offZ = az + dz * share - z[i];
    return offX * offX + offZ * offZ < radius[i] * radius[i];
  }
  function isClear([ax, az], [bx, bz]) {
    if (!length) return true;
    const dx = bx - ax,
      dz = bz - az,
      long = dx * dx + dz * dz || 1;
    if (isIn(last, ax, az, dx, dz, long)) return false;
    for (let i = 0; i < length; i++) {
      if (!isIn(i, ax, az, dx, dz, long)) continue;
      last = i;
      return false;
    }
    return true;
  }
  return { x, z, radius, isClear };
}

// Where a way may go by each of them, outside all the others.
function placesBeside({ x, z, radius }) {
  const { length } = x,
    places = [];
  for (let n = 0; n < length; n++) {
    if (!radius[n]) continue;
    const out = radius[n] / Math.cos(Math.PI / SIDES) + CLEAR, // (so that the way from one place to the next beside it is free too)
      near = Math.sqrt(out * out - radius[n] * radius[n]) + 1e-6; // to where a line from there only touches it
    for (let i = 0; i < SIDES; i++) {
      const angle = ((i + 0.5) / SIDES) * Math.PI * 2,
        [px, pz] = [x[n] + Math.sin(angle) * out, z[n] + Math.cos(angle) * out];
      let k = 0;
      while (k < length && (x[k] - px) ** 2 + (z[k] - pz) ** 2 >= radius[k] * radius[k]) k++;
      if (k === length) places.push([px, pz, Math.sin(angle), Math.cos(angle), near, near / out + 1e-6]);
    }
  }
  return places;
}

// Goes out from a place by whatever it sees, a place at a time: tells whether that is all it ever reaches, none of those among it that the others have come to (`isDone`). Once it meets them it rests.
function floodFrom(place, isDone, sees) {
  const { length } = isDone,
    isMet = new Uint8Array(length),
    reached = [place];
  let next = 0,
    hasMet = false;
  isMet[place] = 1;
  return () => {
    hasMet ||= reached.some(n => isDone[n]);
    if (hasMet) return false;
    const here = reached[next++];
    for (let n = 0; n < length; n++) {
      if (isMet[n] || !sees(here, n)) continue;
      if (isDone[n]) {
        hasMet = true;
        return false;
      }
      isMet[n] = 1;
      reached.push(n);
    }
    return next === reached.length;
  };
}

// Numbers, each with its cost, of which the one with the least is taken first.
function nearestFirst() {
  const costs = [],
    held = [];
  function put(i, cost, one) {
    costs[i] = cost;
    held[i] = one;
  }
  return {
    add(cost, one) {
      let i = held.length;
      while (i) {
        const up = (i - 1) >> 1;
        if (costs[up] <= cost) break;
        put(i, costs[up], held[up]);
        i = up;
      }
      put(i, cost, one);
    },
    take() {
      const [first] = held,
        cost = costs.pop(),
        one = held.pop(),
        { length } = held;
      if (!length) return first;
      let i = 0;
      for (let down = 1; down < length; down = 2 * i + 1) {
        if (down + 1 < length && costs[down + 1] < costs[down]) down++;
        if (costs[down] >= cost) break;
        put(i, costs[down], held[down]);
        i = down;
      }
      put(i, cost, one);
      return first;
    },
  };
}
