/**
 * Evening the edges of a cloth that has come to rest, as a seam sewn double keeps them: an opened front falls in one long line and a
 * hem runs level. The wobble is taken out of the line and the line keeps its length, and the cloth just behind it goes along, so that
 * no piece of it is squeezed to a sliver.
 *
 * @level matter
 * @module
 */
import { openEdges } from './cloth-cut.js';

const IN = 0.5, // how far a point goes towards the middle of its neighbours,
  BACK = -0.53, //   and then away from it again: what is left is the wobble gone and the length kept
  RINGS = 3; // how many points behind the edge go along with it, each less than the one before

/** One pass over the lines of edge points: each goes a share of its way to the middle of those beside it. */
function ease(at, loops, share) {
  for (const loop of loops) {
    const was = loop.map(i => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]),
      n = loop.length;
    for (let j = 0; j < n; j++) {
      const [a, b, c] = [was[(j + n - 1) % n], was[j], was[(j + 1) % n]];
      for (let k = 0; k < 3; k++) at[loop[j] * 3 + k] = b[k] + share * ((a[k] + c[k]) / 2 - b[k]);
    }
  }
}

/** How far the points behind the edges go: the mean of how far those beside them went, a ring at a time. */
function follow(at, was, { index }, loops) {
  const count = at.length / 3,
    moved = new Float64Array(at.length),
    settled = new Uint8Array(count);
  for (const loop of loops)
    for (const i of loop) {
      settled[i] = 1;
      for (let k = 0; k < 3; k++) moved[i * 3 + k] = at[i * 3 + k] - was[i * 3 + k];
    }
  for (let ring = 1; ring <= RINGS; ring++) {
    const sum = new Float64Array(at.length),
      all = new Uint16Array(count);
    for (let c = 0; c < index.length; c++) {
      const t = c - (c % 3),
        i = index[c];
      if (settled[i]) continue;
      for (let o = t; o < t + 3; o++) {
        if (settled[index[o]] !== ring) continue;
        all[i]++;
        for (let k = 0; k < 3; k++) sum[i * 3 + k] += moved[index[o] * 3 + k];
      }
    }
    const share = 1 - ring / (RINGS + 1);
    for (let i = 0; i < count; i++) {
      if (!all[i]) continue;
      settled[i] = ring + 1;
      for (let k = 0; k < 3; k++) {
        moved[i * 3 + k] = sum[i * 3 + k] / all[i];
        at[i * 3 + k] += moved[i * 3 + k] * share;
      }
    }
  }
}

/**
 * @param {Float64Array} at The cloth's points, three numbers each; written to.
 * @param {{ index: ArrayLike<number> }} made Its triangles.
 * @param {number} times How many times its edges are gone over.
 */
export function evenEdges(at, made, times) {
  const loops = openEdges(made.index),
    was = Float64Array.from(at);
  for (let round = 0; round < times; round++) {
    ease(at, loops, IN);
    ease(at, loops, BACK);
  }
  follow(at, was, made, loops);
}
