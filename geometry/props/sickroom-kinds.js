/**
 * The recipes of a doctor's room and a ward: a couch to be examined on, a hospital bed, the curtain round it, scales, a stand for a drip, a cabinet for medicines
 * and a trolley.
 *
 * @level whole
 * @module
 */
import { FITTED } from './craft.js';
import { steelCase } from './desk-parts.js';
import { shelfGoods } from './goods-shelves.js';
import { edgeRail } from './hall-parts.js';
import { hanging } from './hanging-parts.js';
import { curtainRail, dripStand, paddedTop, standingScales } from './sickroom-parts.js';
import { sheetTop, tubeFrame } from './tube-parts.js';

const frame = { part: tubeFrame, tube: 0.032, splay: 0, inset: 0.04, thick: 0.02 },
  MEDICINES = [0xe9ebe8, 0x6b4a2c, 0xc9d8de, 0x3f6f8f, 0xd9d2bd];

/**
 * The recipes of a doctor's room and a ward, by name, as `buildThing` takes them; a bed's head is to -z.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>}
 */
export const SICKROOM = {
  examCouch: {
    title: 'Couch to be examined on',
    usual: { wide: 0.65, deep: 1.9, high: 0.68 },
    recipe: { frame, pads: { part: paddedTop, on: 'frame.top', raised: 0.35 } },
  },
  hospitalBed: {
    title: 'Hospital bed',
    usual: { wide: 0.95, deep: 2.05, high: 0.5 },
    recipe: {
      frame: { ...frame, castors: true, ring: 0.6, color: 0xdfe2e0 },
      pads: {
        part: paddedTop,
        on: 'frame.top',
        thick: 0.14,
        raised: 0.5,
        sheet: 1.02,
        of: 'cloth',
        cover: 0xe8eae6,
        paper: 0xb9cfd8,
        corner: 0.08,
      },
      sides: { part: edgeRail, on: 'pads.sides', make: 'rails', high: 0.36, thick: null, hand: 0.028, rails: 2, every: 0.6, color: null },
    },
  },
  bedCurtain: {
    title: 'Curtain on a rail round a bed',
    bars: false,
    recipe: {
      rail: { part: curtainRail },
      cloth: { part: hanging, on: 'rail.spans', long: 1.75, cloth: 0x9db8b4, deep: 0.045, worn: 0.1, weight: 0.6 },
    },
  },
  bodyScales: { title: 'Scales with a rod', recipe: { scales: { part: standingScales } } },
  dripStand: {
    title: 'Drip on its stand',
    takesRoom: ({ reach = 0.28, high = 1.9 }) => ({ wide: reach * 2.1, deep: reach * 2.1, high }),
    recipe: { stand: { part: dripStand } },
  },
  medicineCabinet: {
    title: 'Cabinet for medicines',
    usual: { wide: 0.8, deep: 0.38, high: 1.7, color: 0xe6e8e5 },
    recipe: {
      case: { part: steelCase, rows: 2, doors: 2, glazed: true, plinth: 0.1 },
      goods: { part: shelfGoods, on: 'case.boards', ...FITTED, high: null, goods: ['bottles', 'boxes'], colors: MEDICINES, full: 0.6 },
    },
  },
  trolley: {
    title: 'Trolley',
    usual: { wide: 0.7, deep: 0.45, high: 0.85 },
    recipe: {
      frame: { ...frame, tube: 0.024, castors: true, inset: 0.015, ring: 0.35 },
      shelf: { part: sheetTop, on: 'frame.ring', wide: null, deep: null, color: 0xc9cdce, of: 'iron', thick: 0.008 },
      top: { part: sheetTop, on: 'frame.top', color: 0xc9cdce, of: 'iron', thick: 0.02 },
    },
  },
};
