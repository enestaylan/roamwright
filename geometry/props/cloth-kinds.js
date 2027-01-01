/**
 * The recipes of what hangs, flies and is tied: banners and flags on their poles, curtains and tapestries on their rods, washing and pennants
 * on a line, canopies, nets, ropes, and what is wrapped in cloth. The wind takes all of it where the cloth's material takes the wind.
 *
 * What stands on the ground has its foot at the origin; what hangs on a wall has its rod's middle there, the wall at its back.
 *
 * @level whole
 * @module
 */
import { boundCloth, cover } from './bound-cloth.js';
import { dressed } from './dressed-parts.js';
import { curtainRod, flag, hanging, pegs, pole, polePair, postFrame } from './hanging-parts.js';
import { featherFlag } from './feather-flag.js';
import { hangingRope, net, netHeap, rope, ropeCoil } from './rope-parts.js';
import { awning } from './stall-parts.js';
import { tassel } from './tassel-parts.js';
import { vessel } from './vessel-parts.js';

const LINE = { part: rope, on: 'poles.tops.0', joins: 'poles.tops.1' },
  TRIM = 0xb08d4a,
  LOZENGE = [
    { shape: 'diamond', wide: 0.62, at: [0.5, 0.46] },
    { shape: 'diamond', wide: 0.34, at: [0.5, 0.46], color: 0x46201c },
  ],
  GEAR = [0x7a2f28, 0x3f5a6a, 0xb08d4a, 0x5a6a44];

/**
 * Banners, flags, curtains, lines, canopies, nets, ropes and what is wrapped, by name.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const CLOTH = {
  tassel: { title: 'Tassel', recipe: { hair: { part: tassel } } },
  banner: {
    title: 'Banner on a pole',
    recipe: {
      pole: { part: pole, high: 4.4, yard: 1.1 },
      cloth: { part: hanging, on: 'pole.yard', long: 2.4, folds: 2, deep: 0.014, hem: 'swallow', border: 0.06 },
    },
  },
  // indoors, on a block of stone; a hall's banners beside its throne
  standingBanner: {
    takesRoom: ({ foot = {}, pole = {} }) => ({
      wide: Math.max(foot.wide ?? 0.36, pole.yard ?? 0.9),
      deep: foot.deep ?? 0.36,
      high: (foot.high ?? 0.12) + (pole.high ?? 3.6),
    }),
    title: 'Banner on a stone foot',
    recipe: {
      foot: { part: dressed, wide: 0.36, deep: 0.36, high: 0.12 },
      pole: { part: pole, on: 'foot.top', high: 3.6, thick: 0.06, sunk: 0, yard: 0.9, under: 0.24, finial: 'spike', metal: TRIM },
      cloth: { part: hanging, on: 'pole.yard', long: 1.7, folds: 2, deep: 0.014, hem: 'swallow', cut: 0.14, border: 0.05 },
    },
  },
  standard: {
    title: 'Standard carried before a troop',
    recipe: {
      pole: { part: pole, high: 2.9, thick: 0.045, narrows: 0.9, sunk: 0.1, yard: 0.62, finial: 'spike', metal: 0xa88c4c },
      cloth: { part: hanging, on: 'pole.yard', long: 0.8, folds: 1, deep: 0.01, fringe: 0.07, border: 0.035, worn: 0.6 },
    },
  },
  featherFlag: { title: 'Feather flag on a bowed rod', recipe: { flag: { part: featherFlag } } },
  flagpole: {
    title: 'Flag on its pole',
    recipe: {
      pole: { part: pole, high: 7, thick: 0.11, narrows: 0.55, sunk: 0.8 },
      flag: { part: flag, on: 'pole.hoist', long: 2, high: 1.2 },
    },
  },
  // indoors on a round foot: it hangs still from its top corner, narrow there and wide at its hem
  standingFlag: {
    title: 'Flag on a stand',
    takesRoom: () => ({ wide: 0.56, deep: 0.36, high: 2.3 }),
    usual: { cloth: 0xb3222b },
    recipe: {
      foot: { part: vessel, of: 'iron', wide: 0.34, high: 0.05, full: 0, closed: true, outline: [[1, 0], [1, 0.4], [0.9, 0.6], [0.16, 1]], color: 0xb9bcbf }, // prettier-ignore
      pole: { part: pole, high: 2.15, thick: 0.028, narrows: 0.9, sunk: 0, yard: 0.14, under: 0.09, finial: 'spike', wood: 0xc3c6c8 },
      cloth: {
        part: hanging,
        on: 'pole.yard',
        wide: 0.18,
        long: 1.45,
        taper: -1.9,
        folds: 2,
        deep: 0.03,
        hem: 'pointed',
        cut: 0.16,
        weight: 0.2,
      },
    },
  },
  curtain: {
    title: 'Pair of curtains on a rod',
    takesRoom: ({ wide = 1.6, long = 2.1 }) => ({ wide: wide * 1.16, deep: 0.16, high: long + 0.06, back: 0 }),
    // both pushed to the ends of their rod, in close folds straight down; `tied: 0.6` catches them in with a band
    usual: { long: 2.1, drawn: 0.8, tied: 0 },
    recipe: {
      rod: { part: curtainRod },
      left: { part: hanging, on: 'rod.halves.0', wide: null, mirrored: true, deep: 0.026 },
      right: { part: hanging, on: 'rod.halves.1', wide: null, deep: 0.026 },
    },
  },
  doorCurtain: {
    takesRoom: ({ wide, long, rod = {}, thick = 0.03, out = 0.08 }) => {
      const end = (rod.over ?? 0.06) + (rod.thick ?? thick) * 1.1;
      return { wide: (rod.wide ?? wide) + 2 * end, high: long, deep: (rod.out ?? out) + 0.07, back: 0 };
    },
    title: 'Curtain across a doorway',
    usual: { wide: 1.1, long: 2 },
    recipe: { rod: { part: curtainRod, over: 0.06 }, cloth: { part: hanging, on: 'rod.rod', deep: 0.05 } },
  },
  wallBanner: {
    takesRoom: ({ wide, long, rod = {}, thick = 0.03, out = 0.04 }) => {
      const end = (rod.over ?? 0.05) + (rod.thick ?? thick) * 1.1;
      return { wide: (rod.wide ?? wide) + 2 * end, high: long, deep: (rod.out ?? out) + 0.07, back: 0 };
    },
    title: 'Banner flat on a wall',
    usual: { wide: 1.9, long: 3.4 },
    recipe: {
      rod: { part: curtainRod, out: 0.04, over: 0.05, rings: 0 },
      cloth: { part: hanging, on: 'rod.rod', folds: 2, deep: 0.01, border: 0.14, weight: 0.4, figures: [{ shape: 'disc', wide: 0.9 }] },
    },
  },
  wallPegs: {
    takesRoom: ({ count = 4, apart = 0.3, out = 0.12 }) => ({ wide: count * apart, deep: out + 0.02, high: 0.2, back: 0 }),
    title: 'Pegs on a wall, a cloak on one of them',
    recipe: {
      pegs: { part: pegs },
      cloak: { part: hanging, on: 'pegs.pegs.1', wide: 0.17, long: 1.1, taper: -1.5, folds: 4, deep: 0.035, cloth: 0x7c7058, weight: 0.4 },
    },
  },
  tapestry: {
    title: 'Tapestry on a wall',
    usual: { wide: 2.2, long: 1.7 },
    recipe: {
      rod: { part: curtainRod, out: 0.05, rings: 0 },
      cloth: { part: hanging, on: 'rod.rod', folds: 3, deep: 0.012, border: 0.12, fringe: 0.06, weight: 0.3, worn: 0.6, figures: LOZENGE },
    },
  },
  clothesline: {
    title: 'Washing on a line',
    recipe: {
      poles: { part: polePair },
      line: { ...LINE, thick: 0.012, sag: 0.22, hangs: 5 },
      washing: {
        part: hanging,
        on: 'line.hangs',
        long: 0.95,
        folds: 3,
        deep: 0.03,
        dyes: [0xb9ad92, 0xa89a7e, 0x7c8890, 0x8a5a48],
        worn: 0.6,
      },
    },
  },
  bunting: {
    title: 'Pennants on a line',
    usual: { wide: 7, high: 3.4 },
    recipe: {
      poles: { part: polePair },
      line: { ...LINE, thick: 0.012, sag: 0.4, hangs: 14 },
      pennants: { part: hanging, on: 'line.hangs', wide: 0.32, long: 0.42, folds: 1, deep: 0.01, hem: 'pointed', cut: 0.95, dyes: GEAR },
    },
  },
  canopy: {
    title: 'Canopy on four posts',
    usual: { wide: 2.8, deep: 2.4 },
    recipe: { frame: { part: postFrame, rise: 0.3 }, canvas: { part: awning, on: 'frame.top' } },
  },
  netRack: {
    title: 'Net hung up to dry',
    usual: { wide: 3.2, high: 1.9 },
    recipe: { poles: { part: polePair, rail: true }, net: { part: net, on: 'poles.rail', long: 1.5, floats: 9 } },
  },
  netHeap: { title: 'Heap of net', recipe: { net: { part: netHeap } } },
  ropeCoil: { title: 'Coil of rope', recipe: { rope: { part: ropeCoil } } },
  noose: { title: 'Rope with a loop at its end', recipe: { rope: { part: hangingRope, end: 'loop' } } },
  shroud: { title: 'Body in its shroud', recipe: { body: { part: boundCloth } } },
  bundle: { title: 'Bundle tied at its neck', recipe: { cloth: { part: boundCloth, shape: 'bundle', long: 0.75 } } },
  packedBedroll: {
    title: 'Bedroll in its straps',
    usual: { long: 0.62, cloth: 0x6a5a48 },
    recipe: { cloth: { part: boundCloth, shape: 'roll' } },
  },
  coveredGoods: {
    title: 'Goods under a tarpaulin',
    usual: { wide: 1.6, deep: 1.1 },
    recipe: { cloth: { part: cover, over: 0.95, hangs: 0.95, uneven: 0.08, splay: 0.1, lumps: 0.18, ropes: 2 } },
  },
};
