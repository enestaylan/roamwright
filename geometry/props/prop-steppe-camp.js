/**
 * A steppe people's camp: a yurt of lashed hides under a cone of hide, a skull on its pole with a mane of burnt grass, a clan's
 * standard hung with skulls and hides, and a ring of hearth stones round a fire's charred sticks. Built like any prop into a
 * kit's builders (`wood`, `cloth`, `trim`, `stone`) about its own origin, from a stream (`R`) in a fixed order. Worker-safe.
 *
 * ```js
 * const camp = createSteppeCampProps({ shapes: { ...createUnitShapes(), ...createFigureUnitShapes() } }),
 *   parts = { wood: new GB(), stone: new GB(), cloth: new GB(), trim: new GB() };
 * camp.yurt(parts, mulberry32(4), 3, 0x7a634a); // three metres from its middle to its wall
 * ```
 *
 * @level place
 * @need a yurt of hides, a clan's standard and a hearth on the steppe
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { hungCloth } from '../cloth/hung-cloth.js';
import { C, TRS, stick } from '../builder/primitives.js';

/** The camp's bone, felt band, smoke hole, door, poles, burnt manes and hearth (sRGB hex). */
export const STEPPE_CAMP = Object.freeze({
  bone: 0xbdb39c,
  band: 0x3a2a1e,
  smokeHole: 0x1e1814,
  door: 0x2a1e16,
  pole: 0x4a3a2a,
  standardPole: 0x4e3c2a,
  socket: 0x1c1a18,
  mane: 0x24201c,
  hearth: 0x6e665a,
  char: 0x2a2018,
});

/**
 * The camp's props over a world's unit shapes.
 * @param {object} o
 * @param {object} o.shapes The unit shapes: `cyl`, `cyl6`, `cone`, `cone6`, `sph`, `box` and `rock`.
 * @param {Partial<typeof STEPPE_CAMP>} [o.palette]
 * @returns {{ yurt: Function, skullPole: Function, clanStandard: Function, hearthRing: Function }}
 *   `yurt(B, R, radius, tone, far = false)` (its hide `tone` sRGB hex, `far` a plainer one for the distance, its door toward
 *   +z), `skullPole(B, R)`, `clanStandard(B, R, tone)` (its hides `tone`) and `hearthRing(B, R)`.
 */
export function createSteppeCampProps({ shapes, palette = {} }) {
  const colours = { ...STEPPE_CAMP, ...palette };

  function yurt(builders, random, rad, tone, far = false) {
    const wall = 1.3 + random() * 0.2,
      roof = rad * 0.85,
      hide = C(tone, 0.05, random),
      band = C(colours.band, 0.1, random);
    builders.cloth.add(far ? shapes.cyl6 : shapes.cyl, hide, TRS(0, 0, 0, 2 * rad, wall, 2 * rad));
    if (!far) builders.cloth.add(shapes.cyl, band, TRS(0, wall - 0.3, 0, 2 * rad + 0.05, 0.1, 2 * rad + 0.05));
    builders.cloth.add(far ? shapes.cone6 : shapes.cone, dim(hide, 0.9), TRS(0, wall - 0.05, 0, 2 * rad + 0.4, roof, 2 * rad + 0.4));
    if (!far) builders.cloth.add(shapes.cyl6, C(colours.smokeHole), TRS(0, wall + roof * 0.82, 0, 0.5, 0.12, 0.5));
    builders.wood.box(0, 0, rad - 0.04, 0.9, 1.2, 0.12, C(colours.door));
    if (!far) builders.cloth.add(shapes.box, dim(hide, 0.8), TRS(0.62, 0.62, rad + 0.04, 0.4, 1.2, 0.05, 0, 0, 0.12)); // the flap, tied back
  }

  function skullPole(builders, random) {
    const tall = 2.1 + random() * 0.6,
      bone = dim(C(colours.bone, 0.12, random), 0.7 + random() * 0.25),
      lean = (random() - 0.5) * 0.12;
    stick(builders.wood, [0, -0.3, 0], [lean, tall, 0], 0.035, C(colours.pole, 0.1, random));
    builders.trim.add(shapes.sph, bone, TRS(lean, tall + 0.1, 0, 0.2, 0.22, 0.24));
    builders.trim.add(shapes.box, bone, TRS(lean, tall - 0.02, 0.05, 0.11, 0.08, 0.12));
    for (const s of [-1, 1]) builders.trim.add(shapes.box, C(colours.socket), TRS(lean + s * 0.05, tall + 0.12, 0.1, 0.05, 0.04, 0.03));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + random(),
        len = 0.35 + random() * 0.3;
      builders.cloth.add(
        shapes.box,
        C(colours.mane, 0.12, random),
        TRS(lean + Math.cos(a) * 0.12, tall + 0.18 - len / 2, Math.sin(a) * 0.12, 0.05, len, 0.02, a, 0, (random() - 0.5) * 0.4),
      );
    }
  }

  function clanStandard(B, R, tone) {
    const tall = 4.2 + R() * 1.2;
    stick(B.wood, [0, -0.4, 0], [0, tall, 0], 0.05, C(colours.standardPole, 0.1, R));
    B.wood.box(-0.55, tall - 0.5, 0, 1.1, 0.07, 0.07, C(colours.standardPole, 0.1, R));
    B.trim.add(shapes.sph, dim(C(colours.bone, 0.1, R), 0.8), TRS(0, tall + 0.12, 0, 0.22, 0.24, 0.26));
    for (const x of [-0.45, 0, 0.45]) {
      const len = 0.9 + R() * 0.6;
      hungCloth(B.cloth, { x, y: tall - 0.5, z: 0, w: 0.16, h: len, color: C(tone, 0.12, R), seed: x + 0.5 });
    }
    B.trim.add(shapes.sph, dim(C(colours.bone, 0.1, R), 0.75), TRS(0.5, tall - 0.62, 0, 0.16, 0.18, 0.2));
  }

  function hearthRing(B, R) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      B.stone.add(shapes.rock, C(colours.hearth, 0.12, R), TRS(Math.cos(a) * 1.5, -0.08, Math.sin(a) * 1.5, 0.5, 0.32, 0.42, R() * TAU));
    }
    for (let i = 0; i < 7; i++) {
      const a = R() * TAU;
      stick(B.wood, [Math.cos(a) * 0.6, 0.05, Math.sin(a) * 0.6], [Math.cos(a) * 0.05, 0.18, Math.sin(a) * 0.05], 0.05, C(colours.char));
    }
  }

  return { clanStandard, hearthRing, skullPole, yurt };
}
