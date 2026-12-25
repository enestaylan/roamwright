/**
 * What the tests of the beasts' heads measure on them (test/feline-face.test.js, test/ursine-swine-face.test.js).
 * @module
 */
import { breedOf } from '../geometry/animals/animal-canine-breeds.js';
import { BEAST_KIN } from '../geometry/animals/beast-kin.js';
import { beastHeadFrame } from '../geometry/animals/beast-skull.js';
import { WITHERS, canineBodyOf } from '../geometry/animals/canine-body.js';
import { lerp } from '../math/numbers/scalar.js';

const WAYS = 16; // round the middle of the head

/** A breed's head: its build `p`, landmarks `A` and table `T`, the frame of its head and the field of its body. */
export function headOf(breed) {
  const p = breedOf({ breed }),
    kin = BEAST_KIN[p.kin],
    A = kin.landmarks(p),
    T = kin.head(p);
  return { p, A, T, head: beastHeadFrame(A, T), field: canineBodyOf(p).field };
}

/** How far apart the skin's two sides are at a height and a place along a head, in head lengths. */
export function breadthAt({ field, head }, up, along) {
  let x = 0;
  while (x < 1 && field.at(...head(x, up, along)) < 0) x += 0.002;
  return x === 0 ? 0 : 2 * x;
}

/** The greatest breadth of a head between two places along it. */
export function broadest(whole, from, to) {
  let most = 0;
  for (let along = from; along < to; along += 0.05)
    for (let up = -0.3; up < 0.25; up += 0.05) most = Math.max(most, breadthAt(whole, up, along));
  return most;
}

/** How far a skin's head reaches each way about its middle, whiskers and hair aside, in head lengths: from the side, or `across` from the front. */
export function outlineOf({ T, head }, { position, aTag }, across) {
  const out = new Float64Array(WAYS),
    [, y0, z0] = head(0, 0.1, 0.5),
    behind = head(0, 0, 0.3)[2];
  // a far skin's few triangles are wide: points along their sides, not their corners alone
  for (let step = 0; step < aTag.length * 4; step++) {
    const v = step >> 2,
      w = v - (v % 3) + ((v + 1) % 3);
    if (Math.abs(aTag[v] - 0.7) < 0.01 || aTag[v] >= 10) continue;
    const [x, y, z] = [0, 1, 2].map(c => lerp(position[v * 3 + c], position[w * 3 + c], (step % 4) / 4) / WITHERS);
    if (z < behind) continue;
    const u = across ? x : z - z0,
      long = Math.hypot(u, y - y0),
      way = Math.round(((Math.atan2(y - y0, u) + Math.PI) / (2 * Math.PI)) * WAYS) % WAYS;
    if (long < 0.7 * T.long) out[way] = Math.max(out[way], long / T.long);
  }
  return out;
}
