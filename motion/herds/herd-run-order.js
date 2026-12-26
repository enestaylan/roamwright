/**
 * The order a running herd keeps on its lines (`planHerdRun`): who comes behind whom, and how fast each may come and how soon halt, so
 * that none ever runs through another. Plain arithmetic, worker-safe.
 *
 * @level place
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

const ELBOW = 0.3, // metres kept from flank to flank and from nose to tail on the way
  FOAL_LAG = 0.3, // and behind a foal, who falls back from its mother's flank now and then
  BESIDE = 3, // metres to either side within which one beast minds another before it
  STRIP = 0.3, // breadth of the strips the ground is kept in while the order is made, metres at the inner edge
  BEFORE = 12, // how many of those before it on its line a beast minds
  ABREAST = 6, // metres one beast may be behind another and still run beside it
  LOOKS = 12, // places on the way in at which two lines are held against each other
  SHARE = 0.45, // of the ground to spare between two, how much a difference of pace may use up, and how much a difference of halt
  PASSES = 12;

/**
 * Puts a herd in order on its lines, from the innermost out: a beast behind another on nearly the same line comes on no slower than the
 * ground between them allows over the whole way, and halts no sooner, so that traced back from their places the two never meet. Lines
 * bend, draw together and apart, and in a bend one of two that are level at the halt is before the other: each two are held against each
 * other all along. Raises `run.pace` and `run.halt` where that is needed.
 * @param {{ pace: Float32Array, halt: Float32Array }} run The plan being made, a grown beast to an index.
 * @param {ReturnType<typeof import('./herd-layout.js').layHerd>} places Where the herd will stand.
 * @param {object} ground
 * @param {number} ground.cx The ring's centre.
 * @param {number} ground.cz The ring's centre.
 * @param {number} ground.inner The ring's inner edge, metres.
 * @param {number[][]} ground.bodies Half the length of the spine and half the breadth of a grown beast, and of a young one.
 * @param {number} ground.weave Metres a beast that has the room may drift from its line.
 * @param {number} ground.longest Seconds the slowest beast is on its way.
 * @param {number} ground.way Metres of the longest line as far as the ring.
 * @param {(i: number, left: number, out: { x: number[], z: number[], yaw: number[] }) => void} ground.lineAt Writes where grown beast i's
 *   line is, and which way it goes, so many metres before the ring.
 * @returns {Float32Array} How far each grown beast may drift from its line: as far as those beside it leave room.
 */
export function orderHerdLines(run, places, { cx, cz, inner, bodies, weave, longest, way, lineAt }) {
  const strips = Math.ceil((TAU * inner) / STRIP),
    { grown, count } = places,
    radius = new Float32Array(count),
    angle = new Float32Array(count),
    order = Uint32Array.from({ length: count }, (_, i) => i),
    free = new Float32Array(grown).fill(weave),
    young = i => places.mother[i] >= 0,
    lead = i => (young(i) ? places.mother[i] : i),
    size = i => bodies[young(i) ? 1 : 0],
    // every beast at each look, and the way it goes there as sine and cosine
    seenAt = new Float32Array(count * LOOKS * 4),
    line = { x: [], z: [], yaw: [] };
  for (let i = 0; i < count; i++) {
    radius[i] = Math.hypot(places.x[i] - cx, places.z[i] - cz);
    angle[i] = Math.atan2(places.x[i] - cx, places.z[i] - cz);
    for (let k = 0; k < LOOKS; k++) {
      const leader = lead(i),
        at = (i * LOOKS + k) * 4;
      lineAt(leader, (way * k) / (LOOKS - 1), line);
      const sin = Math.sin(line.yaw[leader]),
        cos = Math.cos(line.yaw[leader]),
        side = young(i) ? places.side[i] : 0,
        back = young(i) ? places.back[i] : 0;
      seenAt[at] = line.x[leader] + cos * side - sin * back;
      seenAt[at + 1] = line.z[leader] - sin * side - cos * back;
      seenAt[at + 2] = sin;
      seenAt[at + 3] = cos;
    }
  }
  order.sort((a, b) => radius[a] - radius[b] || a - b);
  // who comes behind whom near enough to mind it
  const behind = [],
    before = [],
    last = new Int32Array(strips * BEFORE).fill(-1),
    next = new Uint8Array(strips),
    met = new Int32Array(count).fill(-1);
  for (const i of order) {
    const across = Math.ceil(((BESIDE / radius[i]) * strips) / TAU),
      middle = Math.floor((angle[i] / TAU + 1) * strips),
      stripAt = k => (((middle + k) % strips) + strips) % strips;
    for (let k = -across; k <= across; k++)
      for (let q = stripAt(k) * BEFORE, end = q + BEFORE; q < end; q++) {
        const j = last[q];
        if (j < 0 || met[j] === i || lead(i) === lead(j)) continue;
        met[j] = i;
        behind.push(i);
        before.push(j);
      }
    for (let k = -across; k <= across; k++) {
      const strip = stripAt(k);
      last[strip * BEFORE + next[strip]] = i;
      next[strip] = (next[strip] + 1) % BEFORE;
    }
  }
  // At look k with both as far from the ring, how far i is before j along the way they go, and how far to its side; look -1 is the halt
  let forth = 0,
    aside = 0;
  const hold = (i, j, k) => {
    if (k < 0) {
      const off = angle[i] - angle[j];
      forth = radius[lead(i)] - radius[lead(j)] - radius[i] + radius[j];
      aside = Math.abs(Math.sin(off)) * radius[j];
      return;
    }
    const a = (i * LOOKS + k) * 4,
      b = (j * LOOKS + k) * 4,
      dx = seenAt[a] - seenAt[b],
      dz = seenAt[a + 1] - seenAt[b + 1];
    forth = dx * seenAt[b + 2] + dz * seenAt[b + 3];
    aside = Math.abs(dx * seenAt[b + 3] - dz * seenAt[b + 2]);
  };
  // how far each may drift beside those abreast of it
  for (let p = 0; p < behind.length; p++) {
    const i = behind[p],
      j = before[p],
      a = lead(i),
      b = lead(j),
      apart = radius[a] - radius[b],
      wide = size(i)[1] + size(j)[1] + ELBOW;
    for (let k = -1; k < LOOKS; k++) {
      hold(i, j, k);
      if (Math.abs(apart - forth) > ABREAST || aside < wide || aside > wide + 2 * weave) continue;
      const share = (aside - wide) / 2;
      free[a] = Math.min(free[a], share);
      free[b] = Math.min(free[b], share);
    }
  }
  // the ground to spare between each two at the least, over what they need not to touch
  const spares = Float32Array.from(behind, (i, p) => {
    const j = before[p],
      a = lead(i),
      b = lead(j),
      apart = radius[a] - radius[b],
      wide = size(i)[1] + size(j)[1] + ELBOW,
      long = size(i)[0] + size(j)[0] + (young(j) ? FOAL_LAG : 0);
    let spare = Infinity;
    for (let k = -1; k < LOOKS; k++) {
      hold(i, j, k);
      const left = Math.max(0, aside - free[a] - free[b]);
      if (left < wide) spare = Math.min(spare, apart - forth - long - Math.sqrt(wide * wide - left * left));
    }
    return spare;
  });
  // a foal's place can bind its mother after others were set by her, so the order is gone through until nothing changes
  for (let pass = 0, changed = true; changed && pass < PASSES; pass++) {
    changed = false;
    for (let p = 0; p < spares.length; p++) {
      if (spares[p] === Infinity) continue; // it passes beside
      const after = lead(behind[p]),
        ahead = lead(before[p]),
        pace = run.pace[ahead] - (SHARE * Math.max(0, spares[p])) / longest,
        // short of ground, the one behind comes on later by as much, and closes up as it pulls up
        halt = run.halt[ahead] - (spares[p] > 0 ? SHARE * spares[p] : spares[p]) / run.pace[ahead];
      if (run.pace[after] < pace - 1e-5) {
        run.pace[after] = pace;
        changed = true;
      }
      if (run.halt[after] < halt - 1e-5) {
        run.halt[after] = halt;
        changed = true;
      }
    }
  }
  return free;
}
