/**
 * A long hall under a gabled roof of tiles, as most places that hold a crowd have been: with an arched gable for a bell over its door and a round end it is a
 * church of the Latin rite; without them a barn, a guildhall or a school. It is a recipe of public parts. Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 4 });
 * gabledHall(into, { wide: 9, deep: 20, high: 7.5, bells: 1, apse: true }); // a small church of friars
 * gabledHall(into, { aside: 24, wide: 11, deep: 26, high: 4, pitch: 0.75, stuff: 'wood', wall: 0x6b5844, doorWide: 3.6, doorHigh: 3.4, courses: null }); // a barn
 * gabledHall(into, { aside: 48, wide: 12, deep: 16, high: 7, storeys: 2, bells: 2, ends: 'vane', roof: 0x565a60 }); // a guildhall
 * ```
 *
 * @level whole
 * @need a church with a gabled roof and a bell over its door, a barn, a school or a guildhall
 * @module
 */
import { assemble } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { hungBell } from './belfry-parts.js';
import { finial } from './finial.js';
import { archway } from './gate-parts.js';
import { piercedDrum } from './pierced-drum.js';
import { coneRoof } from './house-parts.js';
import { ridgedRoof, rubbleStorey } from './overhung-parts.js';

const IRON = 0x4a4b4c; // of what stands on its gable

/**
 * What it is put together from.
 * @param {object} own Its words, as `gabledHall` takes them.
 * @returns {Record<string, object | null>} The rows of a recipe (`assemble`).
 */
const partsOf = own => {
  const { wide, deep, high, storeys, wall, stuff, roof, bells, pitch, bellWide } = own,
    total = high * storeys,
    rise = (wide / 2) * Math.tan(pitch),
    span = bells * (bellWide + 0.7) + 0.5,
    round = wide * 0.62;
  return {
    walls: { part: rubbleStorey, wide, deep, high, storeys, wall, stuff, door: own.doorWide, doorHigh: own.doorHigh, windowWide: own.windowWide, windowHigh: own.windowHigh, sills: Math.max(0.6, high - own.windowHigh - 1), apart: own.apart, arched: own.arched, sides: 1, bare: true, lit: 0, courses: own.courses }, // prettier-ignore
    roof: { part: ridgedRoof, on: 'walls.eaves', wide, deep, pitch, hipped: 0, over: own.over, roof, gable: wall, sag: deep * 0.004 },
    apse: own.apse
      ? { part: piercedDrum, on: 'walls.back', ahead: 0, wide: round, high: total * 0.72, foot: 0, sunk: 2, wall, stuff, solid: true, openings: [{ up: total * 0.3, count: 8, wide: 0.5, high: 1.4, head: 'round' }] } // prettier-ignore
      : null,
    apseRoof: own.apse ? { part: coneRoof, on: 'apse.top', rise: round * 0.3, roof } : null,
    ...Object.fromEntries(
      Array.from({ length: bells }, (_, k) => [
        `arch${k}`,
        { part: archway, on: 'walls.front', up: total + rise * 0.72, ahead: -0.3, aside: (k - (bells - 1) / 2) * (bellWide + 0.7), wide: bellWide + 0.7, deep: 0.62, high: bellWide * 2.1 + rise * 0.28, clear: bellWide, spring: bellWide * 0.95 + rise * 0.28, sunk: rise * 0.3, ringThick: 0.2, stones: 11, coping: 0.2, copingOut: 0.08, wall, stone: own.trim, stuff, ringStuff: 'stone', solid: false }, // prettier-ignore
      ]).concat(
        Array.from({ length: bells }, (_, k) => [
          `bell${k}`,
          { part: hungBell, on: 'walls.front', up: total + rise + bellWide * 1.32, ahead: -0.3, aside: (k - (bells - 1) / 2) * (bellWide + 0.7), wide: bellWide * 0.58, yoke: bellWide * 0.98, beam: 0.12 }, // prettier-ignore
        ]),
      ),
    ),
    ends: own.ends === 'none' ? null : { part: finial, on: 'walls.front', up: total + rise + (bells ? bellWide * 2.1 : 0), ahead: -0.3, high: own.endHigh + span * 0.05, ends: own.ends, balls: 1, gilt: IRON }, // prettier-ignore
  };
};

/** The whole hall, its door in the gable to the front. Joints: `door`, before it; `ridge`, over its front; and `solids`. */
export const gabledHall = placedPart(
  'gabledHall',
  {
    wide: [9, 2, 100, 'm'],
    deep: [18, 2, 100, 'm'],
    high: [6.5, 1.5, 60, 'm'], // of a storey
    storeys: [1, 1, 12],
    pitch: [0.5, 0.1, 1.3, 'rad'],
    over: [0.35, 0, 5, 'm'],
    bells: [0, 0, 6], // the arches of its bell gable
    bellWide: [1, 0.3, 8, 'm'],
    apse: [false], // a round end behind
    ends: ['cross'], // of `finial`, on its front; `none` for none
    endHigh: [1, 0.1, 10, 'm'],
    doorWide: [1.8, 0, 12, 'm'],
    doorHigh: [2.9, 0.5, 14, 'm'],
    windowWide: [0.8, 0.2, 8, 'm'],
    windowHigh: [2, 0.3, 14, 'm'],
    apart: [3.2, 0.6, 30, 'm'],
    arched: [true],
    courses: [{ from: 1, every: 1.5, high: 0.26 }],
    wall: [null],
    trim: [null],
    roof: [null],
    stuff: ['rubble'],
    parts: [null], // what differs in one of its rows, by its name; null for the row leaves it out
  },
  (into, own) => {
    const made = assemble(into, partsOf(own), { at: own.at, bone: own.bone, seed: own.seed, ...own.parts });
    return {
      door: made.walls.front,
      ridge: made.ends?.top ?? made.walls.eaves,
      solids: [...made.walls.solids, ...(made.apse?.solids ?? [])],
    };
  },
);
