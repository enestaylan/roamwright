/**
 * Wreckage afloat: broken planks, spars and shingles that ride just awash, thrown together any way or carried along by a current, with casks among
 * them if one likes. Each lies half under, a little tipped.
 *
 * ```js
 * import { flotsam } from 'roamwright/geometry/props/flotsam-parts.js';
 *
 * flotsam(into, { wide: 40, deep: 26, count: 120 }); // after a wreck, on open water
 * flotsam(into, { wide: 12, deep: 80, count: 300, along: 0, strays: 0.5, keeps: (x) => Math.abs(x) > 3 }); // down both sides of a channel
 * ```
 *
 * @level part
 * @need planks, spars and casks afloat after a wreck, jammed in a channel or heaped along a flood's edge
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { underOf, within } from './craft.js';
import { limb } from './limb.js';
import { timber } from './timber.js';

const FAR = 2, // the detail at which a piece keeps its ends' tones alone
  SPAR = 0.34; // how thick a spar is, times a plank's breadth

/** The wreckage, spread over a rectangle about its joint at the height of the water. No joints. */
export const flotsam = definePart(
  'flotsam',
  {
    wide: [20, 0.1, 4000, 'm'],
    deep: [20, 0.1, 4000, 'm'],
    count: [60, 1, 20000],
    long: [[0.8, 4]], // the shortest and the longest, metres; the most are short
    broad: [[0.18, 0.5]], // a plank's breadth, metres
    thick: [0.08, 0.005, 1, 'm'],
    spars: [0.35, 0, 1], // the share of them that are round
    along: [null, -7, 7, 'radians'], // which way they lie, from +z towards +x; any way, if not said
    strays: [0.4, 0, 3.2, 'radians'], // how far each may lie from that
    rides: [0.05, -2, 2, 'm'], // how high its middle lies over the water
    tipped: [0.05, 0, 1, 'radians'],
    keeps: [null], // `(x, z, reach) => true` where the middle of one that reaches so far may lie, in metres from the joint
    groundAt: [null], // the height it lies at by place, `(x, z) => y`, in the frame it is built in: a mat of weed, a shoal. Level if not said
    wood: [[0x7a7064, 0x6e6458, 0x5c5244, 0x8a8174]], // a colour, or a list of them
    mottled: [0.2, 0, 0.8],
  },
  (into, own) => {
    const { wide, deep, long, broad, thick, spars, along, strays, rides, tipped, keeps, wood, mottled, detail, seed } = own,
      chance = mulberry32(seed),
      ground = underOf(own),
      tones = [wood].flat();
    within(into, 'wood', own, builder => {
      for (let i = 0; i < own.count; i++) {
        // each draws as many numbers as the next, so that leaving one out moves no other
        const [x, z] = [(chance() - 0.5) * wide, (chance() - 0.5) * deep],
          half = lerp(...long, chance() ** 2) / 2,
          across = lerp(...broad, chance()),
          way = along === null ? chance() * TAU : along + (chance() - 0.5) * 2 * strays,
          tip = (chance() - 0.5) * 2 * tipped,
          list = (chance() - 0.5) * 0.7,
          isSpar = chance() < spars,
          color = C(pickR(chance, tones), mottled, chance),
          high = rides * (0.4 + 1.2 * chance());
        if (keeps && !keeps(x, z, half)) continue;
        const [ux, uz] = [Math.sin(way) * Math.cos(tip) * half, Math.cos(way) * Math.cos(tip) * half],
          y = ground(x, z) + high,
          [from, to] = [-1, 1].map(end => [x + ux * end, y + Math.sin(tip) * half * end, z + uz * end]);
        if (isSpar)
          limb(builder, [from, to], { thick: across * SPAR, tip: 0.7, sides: detail ? 4 : 6, chance: mulberry32(seed + i) }, color);
        else
          timber(
            builder,
            from,
            to,
            {
              wide: across,
              thick,
              across: [Math.cos(way) * Math.cos(list), Math.sin(list), -Math.sin(way) * Math.cos(list)],
              ease: 0,
              step: detail < FAR ? 1.5 : Infinity,
              seed: seed + i,
            },
            color,
          );
      }
    });
    return {};
  },
);
