/**
 * A boot nobody is in: lost in the mud, stood by a bed, hung up to dry. It stands on its sole and is laid down by the row that puts it somewhere.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { boot } from 'roamwright/geometry/props/boot-part.js';
 *
 * boot(new GeometryBuilder(), { high: 0.4, leather: 0x4a3a2c });
 * // in a list of things (buildGroup): { thing: 'boot', at: [0.12, 0.05, 0], roll: 1.4, left: true } has fallen over
 * ```
 *
 * @level part
 * @need a boot or a shoe that somebody took off or lost
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { paint } from '../builder/stuff.js';
import { rod } from '../shapes/rod.js';
import { standAt, within } from './craft.js';
import { flatPiece } from './timber.js';
import { bentRod } from './turned.js';

// The foot from the heel to the toe: how far along, half its height, half its breadth, how high its middle is; for a length of 1
const FOOT = [
    [0, 0.06, 0.05, 0.13],
    [0.03, 0.12, 0.1, 0.17],
    [0.14, 0.17, 0.128, 0.2],
    [0.34, 0.155, 0.12, 0.19],
    [0.55, 0.115, 0.15, 0.155],
    [0.75, 0.09, 0.163, 0.13],
    [0.9, 0.07, 0.13, 0.112],
    [0.985, 0.04, 0.06, 0.09],
  ],
  // the outlines of its sole and of the heel under it, from the toe back: how far along, half its breadth
  SOLE = [[1, 0.035], [0.96, 0.095], [0.87, 0.15], [0.74, 0.176], [0.5, 0.15], [0.3, 0.122], [0.06, 0.12], [0.005, 0.06]], // prettier-ignore
  HEEL = [[0.29, 0.122], [0.06, 0.12], [0.005, 0.06]], // prettier-ignore
  // its leg from the ankle up, by the share of its height: half its breadth, half its depth, how far back
  LEG = [
    [0, 0.128, 0.165, 0],
    [0.2, 0.13, 0.15, -0.012],
    [0.42, 0.15, 0.165, -0.03],
    [0.7, 0.178, 0.195, -0.045],
    [1, 0.188, 0.2, -0.04],
  ];

/** A boot on its sole, its toe to +z. Joint: `mouth`, the middle of its top. */
export const boot = definePart(
  'boot',
  {
    long: [0.28, 0.06, 1, 'm'], // its sole
    high: [0.34, 0.05, 1.5, 'm'], // to its top; a shoe's is about 0.1
    slack: [0.35, 0, 1], // how far its empty leg has fallen in and creased
    left: [false],
    cuff: [0.045, 0, 0.5, 'm'], // how deep its top is turned down, 0 for not
    strap: [0x2a1e16], // round its ankle; false for none
    leather: [0x3a2c22],
    sole: [0x1f1813],
  },
  (into, own) => {
    const { long, high, slack, left, cuff, strap, detail, seed } = own,
      chance = mulberry32(seed),
      inward = left ? 0.06 : -0.06, // the foot bends to the other's
      ankle = long * 0.24, // over the ground
      heel = -long * 0.24, // the leg's middle is over the joint
      sides = detail ? 7 : 12,
      steps = detail ? LEG.length - 1 : 9,
      tall = high - ankle;
    // its leg's ring at a share of its height
    const legAt = share => {
      const i = Math.min(LEG.length - 2, Math.floor(share * (LEG.length - 1))),
        k = share * (LEG.length - 1) - i;
      return LEG[i].map((value, n) => (value + (LEG[i + 1][n] - value) * k) * long);
    };
    within(into, 'cloth', own, builder => {
      const leather = paint(builder, own.leather),
        light = dim(leather, 1.12),
        dark = dim(leather, 0.32),
        sole = paint(builder, own.sole),
        frame = builder.M?.clone() ?? new Matrix4(),
        // each end domed a little, so that its light is that of a face that looks outward
        tip = ([along, , , color, aside = 0], out) => [along + out * 0.012 * long, 0.003 * long, 0.003 * long, color, aside],
        put = (local, rings) =>
          rod(
            builder,
            { detail, at: frame.clone().multiply(local) },
            detail ? rings : [tip(rings[0], -1), ...rings, tip(rings.at(-1), 1)],
            sides,
          ),
        foot = new Matrix4().makeRotationY(inward).setPosition(0, 0, heel);
      put(
        foot,
        FOOT.map(([z, thick, wide, up]) => [z * long, wide * long, thick * long, leather, -up * long]),
      );
      // the leg stands up: z of its frame is up, and y to the back
      const upright = new Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, ankle, -long * 0.02),
        leg = Array.from({ length: steps + 1 }, (_, i) => {
          const share = i / steps,
            [, wide, deep, back] = legAt(share),
            bow = Math.sin(share * Math.PI),
            crease = slack * long * (i % 2 ? 0.016 : -0.01) * bow,
            fallen = 1 - slack * 0.3 * bow * (0.7 + 0.6 * chance());
          return [share * tall, wide + crease, deep * fallen + crease, leather, back - slack * 0.06 * long * share];
        }),
        [, wide, deep, , back] = leg.at(-1),
        ring = (up, stands, color) => [up, wide * stands, deep * stands, color, back];
      put(upright, leg);
      if (cuff) put(upright, [ring(tall - cuff, 1.1, light), ring(tall + 0.002, 1.06, light)]);
      put(upright, [ring(tall - 0.01, 0.9, dark), ring(tall + 0.003, 0.88, dark)]); // the dark it is open on
      builder.M = frame.clone().multiply(foot);
      for (const [outline, low, top] of [
        [HEEL, 0, 0.07],
        [SOLE, 0.035, 0.085],
      ]) {
        // prettier-ignore
        const right = outline.map(([z, half]) => [half * long, z * long]),
          round = [...right, ...right.map(([x, z]) => [-x, z]).reverse()];
        flatPiece(builder, round, { low: low * long, high: top * long, ease: 0.012 * long }, sole);
      }
      builder.M = frame;
      if (strap !== false && !detail)
        bentRod(
          builder,
          Array.from({ length: 12 }, (_, i) => {
            const angle = (i / 12) * TAU;
            return [Math.sin(angle) * 0.142 * long, ankle * (1.12 - 0.2 * Math.cos(angle)), Math.cos(angle) * 0.18 * long];
          }),
          { thick: 0.014 * long, wide: 0.07 * long, across: [0, 1, 0], sides: 5, closed: true },
          paint(builder, strap),
        );
    });
    return { mouth: standAt(own, [0, high, -long * 0.02]) };
  },
);
