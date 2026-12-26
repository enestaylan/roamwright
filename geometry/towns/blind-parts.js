/**
 * A blind mass of stone, with neither window nor door: one block of a palace nobody people know built, of a jumbled keep, of a crag cut into walls. Set
 * several of unlike breadths and turns against one another, and no two corners agree. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { blindMass } from 'roamwright/geometry/towns/blind-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const masses = blindMass(into, { wide: 30, deep: 38, high: 26, wall: 0x686964, places: [[0, 0, 0], [22, 0, 6, 0.4]] });
 * console.log(masses.length, masses[0].solids); // one of each place, and what bars a walker there
 * ```
 *
 * @level part
 * @need a windowless palace, a jumbled keep: blind masses of stone with thrust-out upper walls, ledges and broken roofs
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { placedPart } from '../builder/placed-part.js';
import { wallMass, wallOf, wedgeCap } from './stonework-parts.js';

/**
 * A blind body with a ledge all round, an upper body thrust out over one side, and two broken wedges for a roof, the second set off to that side and
 * higher, so that the ridge breaks and never makes a hip or a flat top. A shelf on its front, another high on a flank, and a thin plane that leans off
 * the other flank serve no purpose. Its joint: `solids`, of its foot.
 */
export const blindMass = placedPart(
  'blindMass',
  {
    wide: [20, 2, 400, 'm'],
    deep: [20, 2, 400, 'm'],
    high: [20, 2, 800, 'm'], // to where its roof begins
    over: [1], // the side its upper body is thrust out over: 1 for its left, -1 for its right
    thrust: [1.6, 0, 40, 'm'], // how far that is
    parted: [0.55, 0.1, 0.9], // how far up the ledge lies, a share of its height
    ledge: [0.6, 0, 10, 'm'], // how high that is, 0 for none
    across: [false], // whether its ridges run across it
    peak: [0.62, 0, 4], // how high the lower wedge stands, a share of the breadth under it
    odd: [true], // whether it has the shelves and the leaning plane
    sunk: [0.5, 0, 60, 'm'],
    wall: [null],
    ledgeStone: [null], // null, a little darker than the wall
    capStone: [null], // of the higher wedge; null, the same
    besideStone: [null], // of the lower wedge and the leaning plane; null, the same
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, over, thrust, parted, ledge, across, peak, sunk, stuff, seed } = own,
      wall = wallOf(into, own.wall),
      [ledgeStone, capStone, besideStone] = ['ledgeStone', 'capStone', 'besideStone'].map(name => own[name] ?? dim(wall, 0.93)),
      lay = place => wallMass(into, { at: own.at, seed, stuff, wall, solid: false, sunk: 0, ...place }),
      waist = high * parted,
      upper = { wide: wide + thrust * 0.88, deep: deep * 0.9 },
      shift = over * thrust;
    const { solids } = lay({ wide, deep, high: waist, sunk, solid: own.solid });
    if (ledge) lay({ up: waist, wide: wide + 2.6, deep: deep + 2.6, high: ledge, wall: ledgeStone });
    lay({ up: waist + ledge, aside: shift, ...upper, high: high - waist - ledge });

    const [broad, long] = across ? [upper.deep, upper.wide] : [upper.wide, upper.deep],
      rise = Math.min(broad * peak, high * 0.42);
    const cap = (end, times, narrow, stone) => {
      const along = (end * long) / 4,
        beside = over * broad * 0.57 * (1 - narrow),
        place = across ? { aside: along + shift, ahead: -beside, turn: Math.PI / 2 } : { aside: beside + shift, ahead: -along },
        size = { wide: broad * narrow + 0.4, deep: long / 2 + 0.4, rise: rise * times };
      wedgeCap(into, { at: own.at, seed, stuff, up: high - 0.3, ...place, ...size, wall: stone });
    };
    cap(-1, 1, 1, besideStone);
    cap(1, 1.35, 0.72, capStone);
    if (!own.odd) return { solids };

    const shelf = { high: 0.45, wall: ledgeStone },
      flank = wide / 2;
    lay({ ...shelf, aside: -over * wide * 0.2, ahead: deep / 2 + 0.9, up: high * 0.3, wide: wide * 0.4, deep: 1.8 });
    lay({ ...shelf, aside: over * (flank + 0.8), ahead: -deep * 0.1, up: high * 0.72, wide: 1.6, deep: deep * 0.45 });
    const leaning = { aside: -over * (flank + 0.6), ahead: deep * 0.12, roll: over * 0.11 };
    lay({ ...leaning, wide: 0.7, deep: deep * 0.42, high: high * 0.78, sunk, wall: besideStone });
    return { solids };
  },
);
