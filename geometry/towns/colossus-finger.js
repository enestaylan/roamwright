/**
 * A finger of a colossus standing out of the ground, all that is seen of a hand that is buried: its joints with their knuckles and the folds of skin
 * over them, its nail, and the stone's veins. Its feet are `colossusFeet` in `geometry/towns/carved-parts.js`. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { colossusFinger } from 'roamwright/geometry/towns/colossus-finger.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { tip } = colossusFinger(into, { long: 12, thick: 2.6, leans: 0.3, stone: 0x6f7a72 });
 * ```
 *
 * @level part
 * @need a giant's or a buried statue's finger rising out of sand, snow or water
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { uprightJoint } from './house-parts.js';
import { stoneOf } from './stonework-parts.js';

const KNUCKLE = 0.11, // how much thicker it is over a joint
  FOLD = 0.0065, // how near a joint's folds lie to its middle and how broad they are, shares of its length
  NAIL = [0.8, 0.984], // from where to where the nail is, shares of its length
  ROUND = 0.1; // the share of it that rounds off to its tip

/** The finger, its nail to its joint's front and its palm behind, bent a little towards that. Joint: `tip`. */
export const colossusFinger = placedPart(
  'colossusFinger',
  {
    long: [15, 0.5, 400, 'm'], // what stands out of the ground
    thick: [3, 0.1, 100, 'm'], // at the ground
    sunk: [2.5, 0, 100, 'm'], // how much more of it goes on underneath
    joints: [[0.36, 0.7]], // where its knuckles are, shares of its length
    narrows: [0.16, 0, 0.8], // how much thinner it is at its tip
    curls: [0.15, 0, 1], // how far its tip has bent back over its palm, a share of its length
    leans: [0, 0, 1.4, 'rad'],
    leansTo: [0, -7, 7, 'rad'], // where to, from the front towards its left
    veins: [0.22, 0, 0.8], // how much darker and lighter it runs
    nail: [1.35, 0.2, 4], // how much brighter that is than the rest; 1, the same
    stone: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { long, joints, narrows, curls, sunk, veins, seed } = own,
      fine = own.detail ?? 0, // 0 near, 2 from afar
      stone = stoneOf(into, own.stone),
      radius = own.thick / 2,
      chance = mulberry32(seed),
      waves = [1.7, 3.1, 5.3].map(turns => [turns / radius, chance() * TAU]),
      girth = share => {
        const knuckles = joints.reduce((sum, at) => sum + KNUCKLE * Math.exp(-(((share - at) / 0.035) ** 2)), 0),
          rounded = share > 1 - ROUND ? Math.sqrt(Math.max(0, 1 - ((share - 1 + ROUND) / ROUND) ** 2)) : 1;
        return radius * (1 - narrows * share) * (1 + knuckles) * rounded;
      },
      back = share => -curls * long * Math.max(0, share) ** 2,
      fold = share => joints.some(at => [-0.029, 0.023].some(off => Math.abs(share - at - off) < FOLD)),
      at = (share, angle, out = 1) => {
        const r = girth(share) * out;
        return [Math.sin(angle) * r, share * long, back(share) + Math.cos(angle) * r * 0.9];
      },
      foot = -sunk / long,
      sides = [30, 16, 9][fine],
      steps = [48, 24, 10][fine],
      rises = [...new Set([
        ...Array.from({ length: steps + 1 }, (_, i) => lerp(foot, 1 - ROUND, i / steps)),
        ...(fine ? [] : joints.flatMap(joint => [-0.029, 0.023].flatMap(off => [-1.2, -0.9, 0.9, 1.2].map(edge => joint + off + edge * FOLD)))),
        ...[0.2, 0.4, 0.6, 0.75, 0.88, 0.96, 1].map(share => 1 - ROUND + share * ROUND),
      ])].sort((a, b) => a - b), // prettier-ignore
      turn = TRS(0, 0, 0, 1, 1, 1, own.leansTo, own.leans)
        .clone()
        .multiply(TRS(0, 0, 0, 1, 1, 1, -own.leansTo)),
      frame = { ...own, at: own.at ? own.at.clone().multiply(turn) : turn };
    inFrame(into, frame, () => {
      const builder = into[own.stuff];
      sampleSurface(
        builder,
        sides,
        rises.length - 1,
        (u, v) => {
          const share = rises[Math.round(v * (rises.length - 1))];
          return at(share, u * TAU, !fine && fold(share) ? 0.975 : 1);
        },
        (u, v) => {
          const share = lerp(foot, 1, v),
            along = share * long,
            vein = waves.reduce((sum, [k, start], i) => sum + Math.sin(along * k + start + Math.sin(u * TAU + i) * 1.4), 0) / waves.length,
            row = rises[Math.round(v * (rises.length - 1))];
          return stone.map(value => value * (!fine && fold(row) ? 0.5 : 1 + veins * vein));
        },
        { blend: true },
      );
      if (own.nail)
        sampleSurface(
          builder,
          fine ? 4 : 8,
          fine ? 4 : 10,
          (u, v) => {
            const share = lerp(...NAIL, v),
              half = 0.95 * Math.sin(Math.PI * Math.min(1, 0.35 + v * 0.9)),
              [x, y, z] = at(share, (u - 0.5) * 1.8 * half, 1.035);
            return [x, y, z];
          },
          stone.map(value => value * own.nail),
          { back: true },
        );
    });
    return { tip: uprightJoint(frame, [0, long, back(1)]) };
  },
);
