/**
 * A burned harbour's leavings: a pier whose deck the fire took, its piles standing to the deck or burned off near the water and
 * a crossbeam left here and there, the last charred planks at the quay's foot; and fallen beams with their char strewn over a
 * quay's apron. Built into a town pass (`wood`, `stone`) in its frame of `u` along the quay, `v` out from it, placed at
 * (u, y, -v) save the pier, which runs out along +z from the quay's face as a harbour's piers do. Worker-safe.
 *
 * ```js
 * const kit = { stone: into, wood: into, rock: into, Y: groundAt, solid() {} },
 *   shapes = createUnitShapes();
 * burnedPier(kit, mulberry32(4), shapes, { u: 0, reach: 20, sea: 0, top: 2.4, width: 5, pileStep: 3 });
 * quayDebris(kit, mulberry32(5), shapes, { u0: -30, u1: 30, apron: 16, quay: 2.4 });
 * ```
 *
 * @level place
 * @need a harbour after a fire, with charred piles and wreckage on its quay
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';

/** Blackened timber and burnt char (sRGB hex). */
export const BURNED_QUAY = Object.freeze({ timber: 0x3a332b, char: 0x34312d });

/**
 * A pier the fire took, from the quay's face out `reach` metres at `u`.
 * @param {{ wood: object }} kit The town pass.
 * @param {() => number} random The stream it is drawn from.
 * @param {object} shapes The unit shapes (`cyl6`).
 * @param {object} options
 * @param {number} options.u The pier's middle along the quay.
 * @param {number} options.reach How far out its piles still stand.
 * @param {number} options.sea The water's height.
 * @param {number} options.top The quay's (and the deck's) height.
 * @param {number} options.width The pier's width.
 * @param {number} options.pileStep Metres between piles along it.
 * @param {number} [options.timber] Its wood (sRGB hex).
 */
export function burnedPier(kit, random, shapes, { u, reach, sea, top, width, pileStep, timber = BURNED_QUAY.timber }) {
  for (let out = 3; out <= reach; out += pileStep)
    for (const s of [-1, 1]) {
      if (random() < 0.15) continue; // a pile gone altogether
      const whole = random() < 0.3, // standing to the deck, else burned off near the water
        head = whole ? top - 0.2 : sea + 0.2 + random() * 1.2,
        x = u + s * (width / 2 - 0.25);
      kit.wood.add(shapes.cyl6, C(timber, 0.12, random), TRS(x, -5, out, 0.42, head + 5, 0.42, 0, (random() - 0.5) * 0.12));
      if (whole && s > 0 && random() < 0.5) kit.wood.box(u, top - 0.42, out, width, 0.24, 0.26, C(timber, 0.1, random)); // a crossbeam left
    }
  // the deck's last planks at the quay's foot, charred through
  for (let out = 2.2; out < 6 + random() * 4; out += 0.42)
    if (random() < 0.7)
      kit.wood.box(u + (random() - 0.5) * 0.3, top - 0.16, out, width * (0.4 + random() * 0.6), 0.09, 0.38, C(timber, 0.14, random));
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
