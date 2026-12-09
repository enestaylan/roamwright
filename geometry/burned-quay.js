/**
 * A burned harbour's leavings: a pier whose deck the fire took, its piles standing to the deck or burned off near the water and
 * a crossbeam left here and there, the last charred planks at the quay's foot; and fallen beams with their char strewn over a
 * quay's apron. Built into a town pass (`wood`, `stone`) in its frame of `u` along the quay, `v` out from it, placed at
 * (u, y, -v) save the pier, which runs out along +z from the quay's face as a harbour's piers do. Worker-safe.
 * @module
 */

import { TAU } from '../math/scalar.js';
import { C, TRS } from './primitives.js';

/** Blackened timber and burnt char (sRGB hex). */
export const BURNED_QUAY = Object.freeze({ timber: 0x3a332b, char: 0x34312d });

/**
 * A pier the fire took, from the quay's face out `len` metres at `u`.
 * @param {{ wood: object }} K The town pass.
 * @param {() => number} R The stream it is drawn from.
 * @param {object} U The unit shapes (`cyl6`).
 * @param {number} u The pier's middle along the quay.
 * @param {number} len How far out its piles still stand.
 * @param {object} o
 * @param {number} o.sea The water's height.
 * @param {number} o.top The quay's (and the deck's) height.
 * @param {number} o.width The pier's width.
 * @param {number} o.pileStep Metres between piles along it.
 * @param {number} [o.timber] Its wood (sRGB hex).
 */
export function burnedPier(K, R, U, u, len, { sea, top, width, pileStep, timber = BURNED_QUAY.timber }) {
  for (let out = 3; out <= len; out += pileStep)
    for (const s of [-1, 1]) {
      if (R() < 0.15) continue; // a pile gone altogether
      const whole = R() < 0.3, // standing to the deck, else burned off near the water
        head = whole ? top - 0.2 : sea + 0.2 + R() * 1.2,
        x = u + s * (width / 2 - 0.25);
      K.wood.add(U.cyl6, C(timber, 0.12, R), TRS(x, -5, out, 0.42, head + 5, 0.42, 0, (R() - 0.5) * 0.12));
      if (whole && s > 0 && R() < 0.5) K.wood.box(u, top - 0.42, out, width, 0.24, 0.26, C(timber, 0.1, R)); // a crossbeam left
    }
  // the deck's last planks at the quay's foot, charred through
  for (let out = 2.2; out < 6 + R() * 4; out += 0.42)
    if (R() < 0.7) K.wood.box(u + (R() - 0.5) * 0.3, top - 0.16, out, width * (0.4 + R() * 0.6), 0.09, 0.38, C(timber, 0.14, R));
}

/**
 * Fallen beams and their char over a quay's apron, between `u0` and `u1` and out to `apron` from its back.
 * @param {{ wood: object, stone: object }} K The town pass.
 * @param {() => number} R The stream they are drawn from.
 * @param {object} U The unit shapes (`rock`).
 * @param {{ u0: number, u1: number, apron: number, quay: number, count?: number }} o The apron's run, depth and height, and how
 *   many beams (9 if left out).
 * @param {Partial<typeof BURNED_QUAY>} [palette]
 */
export function quayDebris(K, R, U, { u0, u1, apron, quay, count = 9 }, palette = {}) {
  const { timber, char } = { ...BURNED_QUAY, ...palette };
  for (let i = 0; i < count; i++) {
    const u = u0 + 10 + R() * (u1 - u0 - 20),
      v = 8 + R() * (apron - 8);
    K.wood.box(u, quay + 0.1, -v, 0.4, 0.35, 4 + R() * 5, C(timber, 0.12, R), R() * TAU); // a fallen beam
    K.stone.add(U.rock, C(char, 0.08, R), TRS(u, quay - 0.1, -v, 3 + R() * 3, 0.14, 2 + R() * 2, R() * TAU)); // its char
  }
}
