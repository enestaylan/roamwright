/**
 * The ways houses of today's towns are built, as rows of numbers and names: which uses and ages a row is for, how high it goes, how
 * its front is divided, what it is made of, how it ends at the top and what hangs on it. {@link pickStyle} finds the row for a house,
 * {@link dressHouse} draws one house's own colours and habits from it. A world adds rows of its own. Worker-safe.
 *
 * @level whole
 * @module
 */

import { pickR } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { SURFACE } from '../builder/city-surface.js';

/**
 * One way of building. Lengths in metres, ages in years, `[least, most]` where two numbers stand.
 * @typedef {object} CityStyle
 * @property {string[]} uses What the house serves: `home`, `office`, `shop` (a house of trade) or `works` (stores and workshops).
 * @property {number[]} ages How old such houses are today.
 * @property {number[]} heights How high they go.
 * @property {number} storey The height of a storey; `ground` of the lowest.
 * @property {number[]} bay The breadth of a front given to one window.
 * @property {'openings' | 'frame' | 'strips' | 'curtain' | 'grid'} front How a front is divided: windows in a wall; piers from the
 *   ground to the top with windows between; bands of glass; glass all over; a deep lattice of concrete.
 * @property {Array<[string, number[]]>} walls What walls are made of (a name of `SURFACE`) with colours to choose from, sRGB.
 * @property {[string, number[]]} trim Sills, surrounds and cornices, the same way.
 * @property {{ kind: string, share: number[], height: number, reveal: number }} window Its make (`sash`, `casement`, `works`, `tilt`,
 *   `plate`), the share of its bay it fills, its share of the storey's height and how deep it sits in the wall.
 * @property {number[]} frames Colours of window frames, sRGB.
 * @property {Array<[string, number]>} grounds What the lowest storey is (`shop`, `home`, `lobby`, `dock`), each with how often.
 * @property {'heavy' | 'plain' | 'coping' | 'cap'} top How the wall ends.
 * @property {'flat' | 'mansard' | 'gable' | 'hip' | 'pyramid' | 'wedge' | 'lantern' | Array<[string, number]>} roof The roof, or several, each with how often.
 * @property {{ eaves?: number, slope?: number, more?: number, most?: number, gabled?: number, stacks?: number }} [hipped] Of a roof that is hipped: how far its eaves hang out, metres; how much it rises to a metre in, and as much more by chance;
 *   how high it may rise, over which it is flat; under what length of a side it ends in a `gabled` wall there, metres; how far apart small chimneys stand along its ridges (`stacks`), metres, none if not given.
 *   The engine's own (`HIPPED`, city-roof-hipped.js) where not given.
 * @property {Array<[string, number[]]>} [roofs] What a flat roof is covered with, as `walls`; felt if not given.
 * @property {Array<[string, number]>} [onRoof] What those who live below keep on a flat roof, names of `ROOF_THINGS` (city-roof-things.js), each with how often: washing, a boiler of the sun's, a table under
 *   a cloth; no more than its machines if not given.
 * @property {number[]} [parapet] How high its walls rise over the topmost flat roof, metres, at least and at most: a screen round what stands there.
 * @property {number} [setbacks] How many times the house steps back on its way up, at most.
 * @property {import('./tower-masses.js').TowerMasses} [masses] How a tower's parts stand on each other, in place of `setbacks`.
 * @property {false} [washing] `false` where nobody hangs washing out, whatever the way of building this one is `like` has on its balconies, its lines and its roof.
 * @property {Object<string, number>} extras How often it has each of: `balconies`, `loggias`, `glazedStair` (a stair behind glass over all storeys), `fireStair`, `awnings`, `oriels`, `tank`,
 *   `coolers`, `pilasters`, 0 to 1.
 * @property {'glass' | 'lattice'} [stair='glass'] What a `glazedStair` is behind: a sheet of glass, or a lattice of pale cast blocks, open to the air.
 * @property {WallDress} [walling] What is laid on its fronts of stone or plaster; as plain as its make of window has it if not given.
 * @property {BayPlan} [bays] The bays that stand out of its fronts, where it has `oriels`; narrow ones from the first floor up if not given.
 * @property {import('./city-balconies.js').BalconyPlan} [balconies] Its balconies, where it has them: how they are set out, of what make, with what on
 *   them; bare ones of iron, one over the other, if not given.
 * @property {'window' | 'split'} [coolers='window'] Whether a cooler sits in a window or hangs under it, the fan of one in two halves.
 * @property {import('./city-awning.js').AwningForm} [awning] How its awnings are made; striped cloth on folding arms if not given.
 * @property {number[]} [shutters] Colours of the shutters that stand open on either side of its windows, sRGB; none if not given.
 * @property {number[]} [doors] Colours of its doors, sRGB; `fascias`, `awnings`, `slates` those of its shops' boards, its canvas and its sloping
 *   roofs. The engine's own if not given.
 * @property {number} [neglect=1] How its years show, times what they do by themselves: 0.4 for a street that is painted every spring, 1.5 where nobody has for long.
 * @property {{ tags?: number, dishes?: number, washing?: number, vents?: number }} [marks] What those who live and pass there have left on its fronts, each 0 to 1: sprayed names on its
 *   shutters and lowest walls, dishes and vents (by the window), and washing on lines under its windows.
 * @property {boolean} [asked] True for a row that only a house which names it is built by.
 */

/**
 * What is laid on a front of stone or plaster, over the bare wall.
 * @typedef {object} WallDress
 * @property {number} [arch=0] How round the heads of its windows are: 0 flat, 1 half a circle.
 * @property {string[]} [over] What stands over the windows of each storey, from the first floor up, the last for all above it: `lintel`,
 *   `surround`, `hood`, `pediment` or `none`.
 * @property {number} [quoins=0] How far the stones at a front's corners reach along it, metres.
 * @property {number} [courses=0] How high the band at each floor is, metres.
 */

/**
 * How bays stand out of a front.
 * @typedef {object} BayPlan
 * @property {number[]} [windows=[1]] How many windows wide they may be.
 * @property {number} [depth=0.7] How far they stand out, metres.
 * @property {number} [from=0] The storey they begin at, 0 the first over the ground.
 * @property {number} [short=0] How many storeys they end under the top.
 * @property {'every' | 'middle' | 'ends'} [at='every'] Where they stand: here and there along the front, in its middle or at both ends.
 * @property {'brackets' | 'moulding' | 'ground'} [foot='moulding'] What carries them. One that stands on the `ground` is a shallow field of the wall in another colour, over all storeys, with the house's own windows.
 * @property {boolean} [timber=false] Whether they are of boards, in the colour of the window frames, or of the stuff of the trim.
 * @property {Array<[string, number[]]>} [walls] A stuff of their own, as the style's `walls`.
 * @property {number} [apart] How many windows are left free between two, where they stand at `every`; one or two if not given.
 * @property {boolean} [gable=false] Whether a field that stands on the ground ends in a gable over the eaves.
 */

const BRICKS = [0x8a4b37, 0x9a5a42, 0x7b4335, 0xa06a4c, 0x6e4a3d, 0xb08a68, 0x8f5f4c];
const STONES = [0xc9bda4, 0xbfb29a, 0xd2c7b0, 0xb5aa98, 0xc4b08e];
const RENDERS = [0xd9ceb8, 0xcbb894, 0xc7a583, 0xd8d3c6, 0xb9b8ae, 0xc99f86, 0xa9b0a6];
const CONCRETES = [0xa7a298, 0x99958d, 0xb5afa3, 0x8f8b84];

/** The engine's own ways of building ({@link CityStyle}), by name. */
export const CITY_STYLES = Object.freeze({
  terrace: {
    uses: ['home'],
    ages: [90, 180],
    heights: [8, 15],
    storey: 3.15,
    ground: 3.5,
    bay: [1.9, 2.6],
    front: 'openings',
    walls: [
      ['brick', BRICKS],
      ['brick', BRICKS],
      ['render', RENDERS],
      ['stone', [0x9c8066, 0x8f7560]],
    ],
    trim: ['stone', [0xb9ad98, 0xa8987f, 0xcfc6b4]],
    window: { kind: 'sash', share: [0.42, 0.5], height: 0.62, reveal: 0.16 },
    frames: [0xe4e0d4, 0x2c2f2c, 0x4a3a2c, 0xd8d4c8],
    grounds: [
      ['home', 5],
      ['shop', 1],
    ],
    top: 'heavy',
    roof: 'gable',
    extras: { oriels: 0.25, coolers: 0.1 },
  },
  walkup: {
    uses: ['home', 'shop'],
    ages: [80, 150],
    heights: [14, 23],
    storey: 3.1,
    ground: 4,
    bay: [2.1, 2.9],
    front: 'openings',
    walls: [
      ['brick', BRICKS],
      ['brick', BRICKS],
      ['brick', [0xa9825f, 0xb39271]],
    ],
    trim: ['stone', [0xb7aa92, 0x9d7f67, 0xc9c0ae, 0x8a6a58]],
    window: { kind: 'sash', share: [0.38, 0.46], height: 0.58, reveal: 0.15 },
    frames: [0x2a2c2b, 0xdedace, 0x3a332c],
    grounds: [
      ['shop', 4],
      ['home', 1],
    ],
    top: 'heavy',
    roof: 'flat',
    extras: { fireStair: 0.6, awnings: 0.6, coolers: 0.22, tank: 0.35 },
  },
  mansion: {
    uses: ['home', 'office', 'shop'],
    ages: [90, 160],
    heights: [16, 27],
    storey: 3.35,
    ground: 4.4,
    bay: [2.3, 3],
    front: 'openings',
    walls: [
      ['stone', STONES],
      ['stone', STONES],
      ['render', RENDERS],
    ],
    trim: ['stone', [0xd0c5af, 0xc2b69f]],
    window: { kind: 'casement', share: [0.42, 0.5], height: 0.72, reveal: 0.22 },
    frames: [0xd9d6cc, 0x6b6f6b, 0xe6e2d8],
    grounds: [
      ['shop', 4],
      ['home', 1],
    ],
    top: 'plain',
    roof: 'mansard',
    extras: { balconies: 0.75, awnings: 0.55, oriels: 0.1 },
  },
  court: {
    uses: ['home'],
    ages: [70, 110],
    heights: [24, 58],
    storey: 3,
    ground: 4.2,
    bay: [2.5, 3.3],
    front: 'openings',
    walls: [
      ['brick', [0xb08a68, 0x9a5a42, 0xa9825f, 0x8a5a48]],
      ['brick', BRICKS],
    ],
    trim: ['stone', [0xcfc5b2, 0xbdb19a]],
    window: { kind: 'casement', share: [0.5, 0.64], height: 0.55, reveal: 0.14 },
    frames: [0x3a4a44, 0x2d2f30, 0xd6d3c9],
    grounds: [
      ['lobby', 1],
      ['shop', 2],
    ],
    top: 'coping',
    roof: 'flat',
    setbacks: 2,
    extras: { tank: 0.7, coolers: 0.25, awnings: 0.3 },
  },
  works: {
    uses: ['works', 'office', 'home'],
    ages: [80, 150],
    heights: [12, 27],
    storey: 4,
    ground: 4.6,
    bay: [3.2, 4.2],
    front: 'frame',
    walls: [
      ['brick', BRICKS],
      ['brick', BRICKS],
      ['brick', [0xa8947a, 0x6e4a3d]],
    ],
    trim: ['stone', [0xa99c86, 0x8f8372]],
    window: { kind: 'works', share: [0.86, 0.92], height: 0.66, reveal: 0.2 },
    frames: [0x2e3a38, 0x35312c, 0x6f7468],
    grounds: [
      ['dock', 3],
      ['shop', 2],
    ],
    top: 'plain',
    roof: 'flat',
    extras: { tank: 0.6, fireStair: 0.35 },
  },
  bank: {
    uses: ['office'],
    ages: [70, 125],
    heights: [22, 110],
    storey: 3.7,
    ground: 6,
    bay: [2.8, 3.6],
    front: 'frame',
    walls: [
      ['stone', STONES],
      ['stone', [0xb6a78c, 0xc7baa2]],
      ['brick', [0xb08a68, 0xa9825f]],
    ],
    trim: ['stone', [0xb9ad96, 0x9f9582]],
    window: { kind: 'sash', share: [0.6, 0.72], height: 0.62, reveal: 0.24 },
    frames: [0x2c302f, 0x4b5550, 0x5b4a35],
    grounds: [
      ['lobby', 3],
      ['shop', 1],
    ],
    top: 'heavy',
    roof: 'flat',
    setbacks: 4,
    extras: { tank: 0.4 },
  },
  slab: {
    uses: ['home'],
    ages: [40, 65],
    heights: [20, 62],
    storey: 2.85,
    ground: 3.6,
    bay: [3.2, 4],
    front: 'openings',
    walls: [
      ['panel', CONCRETES],
      ['panel', [0xb9b3a4, 0xa8a69c]],
      ['render', [0xc9c4b6, 0xbfb79f]],
    ],
    trim: ['concrete', CONCRETES],
    window: { kind: 'tilt', share: [0.5, 0.66], height: 0.5, reveal: 0.1 },
    frames: [0xdcdad2, 0x54504a],
    grounds: [
      ['lobby', 2],
      ['shop', 1],
    ],
    top: 'coping',
    roof: 'flat',
    extras: { loggias: 0.85 },
  },
  ribbon: {
    uses: ['office', 'shop'],
    ages: [35, 70],
    heights: [14, 60],
    storey: 3.5,
    ground: 4.6,
    bay: [1.4, 1.8],
    front: 'strips',
    walls: [
      ['concrete', CONCRETES],
      ['stone', [0xb8b0a0, 0x9e9a92]],
      ['metal', [0x8b8f90, 0x7d776b]],
      ['brick', [0x8a5a48, 0x9b7d63]],
    ],
    trim: ['metal', [0x5c5f60, 0x8a8c8b]],
    window: { kind: 'plate', share: [1, 1], height: 0.5, reveal: 0.14 },
    frames: [0x3a3c3d, 0x8d8f8d, 0x4d4236],
    grounds: [
      ['shop', 2],
      ['lobby', 2],
    ],
    top: 'cap',
    roof: 'flat',
    setbacks: 1,
    extras: {},
  },
  lattice: {
    uses: ['office', 'works'],
    ages: [40, 65],
    heights: [16, 70],
    storey: 3.5,
    ground: 5,
    bay: [2.6, 3.6],
    front: 'grid',
    walls: [
      ['concrete', CONCRETES],
      ['concrete', [0xb8b2a6, 0xa59f93]],
    ],
    trim: ['concrete', CONCRETES],
    window: { kind: 'plate', share: [0.86, 0.9], height: 0.7, reveal: 0.55 },
    frames: [0x3a3632, 0x56524a],
    grounds: [
      ['lobby', 3],
      ['shop', 1],
    ],
    top: 'cap',
    roof: 'flat',
    extras: {},
  },
  glass: {
    uses: ['office'],
    ages: [0, 35],
    heights: [18, 220],
    storey: 3.9,
    ground: 6.4,
    bay: [1.45, 1.7],
    front: 'curtain',
    walls: [
      ['metal', [0x6f7678, 0x4f5658, 0x8d9290]],
      ['stone', [0xa8a49a, 0x8c8a86]],
    ],
    trim: ['metal', [0x82888a, 0x4c5254, 0xa2a6a5]],
    window: { kind: 'plate', share: [1, 1], height: 1, reveal: 0 },
    frames: [0x5c6466, 0x33393b, 0x9aa0a0],
    grounds: [['lobby', 1]],
    top: 'cap',
    roof: 'flat',
    setbacks: 2,
    extras: {},
  },
  infill: {
    uses: ['home', 'shop'],
    ages: [0, 30],
    heights: [12, 40],
    storey: 3.05,
    ground: 4,
    bay: [2.9, 3.9],
    front: 'openings',
    walls: [
      ['brick', [0x5b4a44, 0x8d7f72, 0xa79684, 0x7d4a3c, 0x6f6a66]],
      ['render', [0xd6d4cd, 0xc3bfb4, 0x8d9290]],
      ['panel', [0x84888a, 0xa39a8a]],
    ],
    trim: ['metal', [0x35393a, 0x75797a]],
    window: { kind: 'tilt', share: [0.5, 0.72], height: 0.74, reveal: 0.18 },
    frames: [0x2a2d2e, 0x3f4142, 0x6b6e6e],
    grounds: [
      ['shop', 2],
      ['lobby', 1],
    ],
    top: 'cap',
    roof: 'flat',
    setbacks: 1,
    extras: { balconies: 0.6, awnings: 0.2 },
  },
  // the tall plastered houses of flats of a port's great years: shops below, stone about every window, closed bays over the street
  apartment: {
    asked: true,
    uses: ['home', 'shop'],
    ages: [95, 150],
    heights: [10, 28],
    storey: 3.4,
    ground: 4.3,
    bay: [1.75, 2.35],
    front: 'openings',
    walls: [
      ['render', [0xd9ccb0, 0xcfc6b4, 0xd6bb8c, 0xc8b48c]],
      ['render', [0xd9a98c, 0xc98f76, 0xb9b3a6, 0xa79f98]],
      ['render', [0xc9d6c6, 0x9fb0b4, 0xe0b48c]],
      ['stone', [0xc9bda4, 0xb5aa98]],
      ['brick', [0xa0583f, 0x9a5a42]],
    ],
    trim: ['stone', [0xe2dccc, 0xd8cfba, 0xc8bea8]],
    window: { kind: 'casement', share: [0.5, 0.58], height: 0.72, reveal: 0.2 },
    frames: [0xe8e4da, 0xd9d6cc, 0x5a4636, 0x39453f],
    grounds: [
      ['shop', 4],
      ['home', 1],
    ],
    top: 'heavy',
    roof: [
      ['flat', 3],
      ['hip', 2],
    ],
    slates: [0x9a6a55, 0x8f5f4c, 0xa67a62, 0x86604f],
    extras: { balconies: 0.6, awnings: 0.5, oriels: 0.5, coolers: 0.35, pilasters: 0.3 },
    coolers: 'split',
    balconies: {
      at: [
        ['columns', 3],
        ['floors', 2],
        ['middle', 2],
        ['scattered', 2],
      ],
      kinds: [
        ['iron', 4],
        ['bellied', 3],
        ['stone', 3],
        ['french', 1],
        ['closed', 1],
        ['solid', 0.5],
      ],
      ...{ other: 0.3, gaps: 0.18, things: { plants: 0.45, washing: 0.14, cooler: 0.3 } },
    },
    walling: { arch: 0, over: ['pediment', 'hood', 'surround'], quoins: 0.42, courses: 0.16 },
    bays: { windows: [1, 2, 3], depth: 0.85, short: 0, at: 'middle', foot: 'brackets' },
  },
  // The estates of flats and houses that towns of dry countries built from the 1980s on: rendered, with tiled roofs, white balconies and fields of a second colour. All only by name.
  estateSlab: {
    asked: true,
    uses: ['home'],
    ages: [15, 45],
    heights: [12, 36],
    storey: 2.9,
    ground: 3,
    bay: [3, 3.5],
    front: 'openings',
    walls: [['render', [0xe3dbc6, 0xddd3ba]]],
    trim: ['render', [0xefebe0, 0xe8e3d4]],
    window: { kind: 'casement', share: [0.46, 0.52], height: 0.5, reveal: 0.12 },
    frames: [0x4a3c33, 0x54463b],
    grounds: [['home', 1]],
    top: 'cap',
    roof: 'hip',
    hipped: { eaves: 0.5, slope: 0.4, more: 0.04, most: 3.4, stacks: 9 },
    slates: [0xab7356, 0xa36c51, 0xb27b5e],
    extras: { balconies: 1, oriels: 1, coolers: 0.5 },
    coolers: 'split',
    balconies: { at: 'columns', every: 3, kinds: 'curved', depth: 1.45, afar: true, things: { plants: 0.25, washing: 0.12, cooler: 0.2 } },
    walling: { over: ['surround'], courses: 0 },
    bays: { windows: [1], depth: 0.45, at: 'every', apart: 2, foot: 'ground', gable: true, walls: [['render', [0x8f8a62, 0x857f58]]] },
    neglect: 0.7,
  },
  // The low blocks with a flat roof between two of those: a stair behind blue glass, bowed balconies beside it.
  estateLink: {
    asked: true,
    uses: ['home'],
    ages: [15, 45],
    heights: [9, 20],
    storey: 3,
    ground: 3,
    bay: [3.2, 3.7],
    front: 'openings',
    walls: [['render', [0xe6dfcd, 0xe0d8c3]]],
    trim: ['render', [0xefebe0]],
    window: { kind: 'casement', share: [0.44, 0.5], height: 0.5, reveal: 0.12 },
    frames: [0x3f4650, 0x4a3c33],
    grounds: [['lobby', 1]],
    top: 'cap',
    roof: 'flat',
    roofs: [['concrete', [0xa39c90, 0x968f83]]],
    extras: { balconies: 1, glazedStair: 1, coolers: 0.4 },
    coolers: 'split',
    balconies: { at: 'columns', every: 2, kinds: 'curved', depth: 1.6, afar: true, things: { plants: 0.3, washing: 0.1 } },
    walling: { over: ['none'], courses: 0.14 },
    neglect: 0.7,
  },
  // A tower of flats that stands free on all sides, its balconies at the corners.
  estatePoint: {
    asked: true,
    uses: ['home'],
    ages: [15, 45],
    heights: [30, 75],
    storey: 2.85,
    ground: 3.4,
    bay: [2.7, 3.2],
    front: 'openings',
    walls: [['render', [0xcdbf9c, 0xc7b894]]],
    trim: ['render', [0xddd3bb, 0xd6cbb0]],
    window: { kind: 'casement', share: [0.62, 0.7], height: 0.48, reveal: 0.12 },
    frames: [0xe6e2d6, 0x4a3c33],
    grounds: [['lobby', 1]],
    top: 'cap',
    roof: 'hip',
    hipped: { eaves: 0.35, slope: 0.34, more: 0.03, most: 2.6, stacks: 7 },
    slates: [0xb07a5c, 0xa87255],
    extras: { balconies: 1, oriels: 1, coolers: 0.35 },
    coolers: 'split',
    balconies: { at: 'columns', every: 2, kinds: 'solid', depth: 1.3, afar: true, things: { washing: 0.1, cooler: 0.2 } },
    walling: { over: ['none'], courses: 0.1 },
    bays: { windows: [1], depth: 0.3, at: 'middle', foot: 'ground', walls: [['render', [0x9c9372, 0xa79c78]]] },
    neglect: 0.9,
  },
  // A house of two or three storeys of today, alone or one of a row: eaves all round, a balcony, white about its windows.
  estateHouse: {
    asked: true,
    uses: ['home'],
    ages: [10, 45],
    heights: [5, 11],
    storey: 2.9,
    ground: 3.1,
    bay: [3, 3.8],
    front: 'openings',
    walls: [['render', [0xe5dcc6, 0xdfd3b8, 0xe9e3d3]]],
    trim: ['render', [0xf0ece2]],
    window: { kind: 'casement', share: [0.44, 0.54], height: 0.5, reveal: 0.14 },
    frames: [0x5b4332, 0xe9e6dd, 0x4a3c33],
    grounds: [['home', 1]],
    top: 'cap',
    roof: 'hip',
    hipped: { eaves: 0.7, slope: 0.46, more: 0.08, most: 4, stacks: 8 },
    slates: [0xab7050, 0xa3694c, 0x9a5f4a, 0xb27a5a],
    extras: { balconies: 0.85, coolers: 0.45 },
    coolers: 'split',
    balconies: { at: [['columns', 2], ['middle', 1]], every: 3, kinds: [['iron', 2], ['solid', 2], ['curved', 1]], depth: 1.4, things: { plants: 0.5, washing: 0.15 } }, // prettier-ignore
    walling: { over: ['surround'], courses: 0 },
    neglect: 0.6,
  },
});

const within = (value, [least, most]) => value >= least && value <= most;

/**
 * Finds a way of building for a house.
 *
 * @param {object} house What is asked: any part may be left out.
 * @param {string} [house.use='home'] What it serves (`home`, `office`, `shop`, `works`).
 * @param {number} [house.age=60] How old it is, years.
 * @param {number} [house.height=18] How high it is to be, metres.
 * @param {() => number} random Gives the next number from 0 to 1.
 * @param {Object<string, CityStyle>} [styles] The rows to choose from.
 * @returns {string} The name of a row that fits use, age and height; where none fits all, one that fits use and height, else the
 *   nearest in height.
 */
export function pickStyle({ use = 'home', age = 60, height = 18 }, random, styles = CITY_STYLES) {
  const names = Object.keys(styles).filter(name => !styles[name].asked),
    forUse = names.filter(name => styles[name].uses.includes(use)),
    fitting = forUse.filter(name => within(height, styles[name].heights)),
    ofAge = fitting.filter(name => within(age, styles[name].ages));
  if (ofAge.length) return pickR(random, ofAge);
  if (fitting.length) {
    const away = name => Math.max(styles[name].ages[0] - age, age - styles[name].ages[1], 0);
    return fitting.reduce((best, name) => (away(name) < away(best) ? name : best));
  }
  const off = name => Math.max(styles[name].heights[0] - height, height - styles[name].heights[1], 0),
    asked = forUse.length ? forUse : names;
  return asked.reduce((best, name) => (off(name) < off(best) ? name : best));
}

function weighted(random, rows) {
  let left = random() * rows.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [name, weight] of rows) if ((left -= weight) <= 0) return name;
  return rows.at(-1)[0];
}

// A colour a little lighter or darker and warmer or cooler than its row's, so that no two houses have the same.
function varied(hex, random, by = 0.12) {
  const light = 1 + (random() - 0.5) * 2 * by,
    warm = 1 + (random() - 0.5) * by * 0.6,
    [red, green, blue] = C(hex);
  return [red * light * warm, green * light, (blue * light) / warm].map(n => Math.min(1, n));
}

const DOORS = [0x3a2a20, 0x274034, 0x1f2c3c, 0x5c2620, 0x242424, 0x6a5a3a];
const FASCIAS = [0x2c3a3c, 0x5a2a24, 0x24382c, 0xc9bfa6, 0x1f2430, 0x8a6a34, 0x3c3440, 0xd6d2c6, 0x7a2f26, 0x31506a];
const AWNINGS = [0x7a2c26, 0x2f4a3a, 0xc8b88e, 0x33455c, 0x8c6a3a, 0x5a5752];
const FELTS = [0x4c4a47, 0x6b6862, 0x3b3a39, 0x8a867d];
const SLATES = [0x4b5056, 0x5a5c5e, 0x434a4e, 0x6a5248];

function coveringOf(roofs, random) {
  const [kind, colours] = roofs.length > 1 ? pickR(random, roofs) : roofs[0];
  return { surface: SURFACE[kind], colour: varied(pickR(random, colours), random) };
}

/**
 * Draws one house's own dress from its row: its colours, what its lowest storey is and what hangs on it.
 *
 * @param {CityStyle} style The row.
 * @param {number} age The house's age, years: older is dirtier.
 * @param {() => number} random Gives the next number from 0 to 1.
 * @returns {object} `wall`, `trim`, `frame`, `door`, `fascia`, `awning`, `roof`, `slate`, `iron`, each `{ surface, colour }`; `wear` 0 to
 *   1; `ground` the lowest storey's use; `has` the extras it has, true or false; `seed` 0 to 255; `share` how much of its bay a window
 *   fills; `roofForm` the roof it has.
 */
export function dressHouse(style, age, random) {
  const [wallKind, wallColours] = pickR(random, style.walls),
    [trimKind, trimColours] = style.trim,
    [least, most] = style.window.share,
    painted = (hexes, by) => ({ surface: SURFACE.paint, colour: varied(pickR(random, hexes), random, by) }),
    has = {};
  for (const [extra, often] of Object.entries(style.extras)) has[extra] = random() < often;
  const roofForm = typeof style.roof === 'string' ? style.roof : weighted(random, style.roof),
    tiled = roofForm === 'hip';
  return {
    roofForm,
    wall: { surface: SURFACE[wallKind], colour: varied(pickR(random, wallColours), random) },
    trim: { surface: SURFACE[trimKind], colour: varied(pickR(random, trimColours), random, 0.08) },
    frame: painted(style.frames, 0.06),
    door: painted(style.doors ?? DOORS),
    fascia: painted(style.fascias ?? FASCIAS),
    awning: painted(style.awnings ?? AWNINGS),
    roof: coveringOf(style.roofs ?? [['felt', FELTS]], random),
    slate: { surface: tiled ? SURFACE.pantiles : SURFACE.slate, colour: varied(pickR(random, style.slates ?? SLATES), random) },
    iron: { surface: SURFACE.metal, colour: varied(0x26292a, random, 0.2) },
    wear: Math.min(0.95, (0.12 + (age / 140) * (0.5 + random() * 0.5)) * (style.neglect ?? 1)),
    ground: weighted(random, style.grounds),
    has,
    seed: Math.floor(random() * 256),
    share: least + (most - least) * random(),
    ...(style.bays?.walls && { bay: coveringOf(style.bays.walls, random) }),
    ...(style.shutters && { shutter: painted(style.shutters, 0.06) }),
  };
}
