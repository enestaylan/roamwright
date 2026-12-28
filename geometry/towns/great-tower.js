/**
 * A great round tower in one call: the pierced shaft with its bands of brick, a gallery thrust out near its head, a drum of windows set back over it, a
 * tall cone of lead, and a stair to a door high above the ground. It is a recipe of public parts: any of them is changed or left out
 * by its name, so the same call gives a town's watchtower, a lighthouse, a keep or a water tower. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { greatTower } from 'roamwright/geometry/towns/great-tower.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * greatTower(into, { wide: 16, high: 45, cone: 18 });
 * greatTower(into, { aside: 40, wide: 7, high: 22, drum: 3.5, setBack: 1, parapet: 'rail', cone: 2.4, wall: 0xe6e0d2 }); // a lighthouse
 * greatTower(into, { aside: 70, wide: 13, high: 17, cone: 0, drum: 0, parts: { stair: null } }); // a squat keep, open to the sky
 * ```
 *
 * @level whole
 * @need a great stone tower over a town, with a gallery, a pointed lead roof and a stair to its door
 * @need a lighthouse, a keep or a water tower, round and of any height
 * @module
 */
import { assemble } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { piercedDrum } from './pierced-drum.js';
import { uprightJoint } from './house-parts.js';
import { galleryRing, seamedCone, stairAround } from './tower-head-parts.js';

const DOOR = { boards: 0x4a3828, stone: 0xa89a86 };

/**
 * The rows of a great tower, for `assemble`, as `greatTower` is told them.
 * @param {object} own Its words.
 * @returns {Object<string, object | null>} `shaft`, `gallery`, `drum`, `cone` and `stair`.
 */
const partsOf = own => {
  const { wide, high, narrows, sunk, wall, stuff, bands, windows, drum, setBack, drumWindows, out, parapet, cone, roof, door, doorHigh, doorTurn, stairFrom, stairStuff } = own, // prettier-ignore
    head = wide * narrows,
    solid = { wall, stuff };
  return {
    shaft: {
      ...{ part: piercedDrum, wide, high, narrows, sunk, bands, ...solid },
      openings: [
        ...windows,
        ...(door ? [{ up: doorHigh, turn: doorTurn, wide: door, high: door * 1.75, head: 'round', deep: 0.5, back: DOOR.boards, trim: DOOR.stone, trimWide: 0.32, sill: 0.16 }] : []), // prettier-ignore
      ],
    },
    gallery: parapet === null ? null : { part: galleryRing, on: 'shaft.top', out, parapet, stone: wall, stuff },
    drum: drum
      ? { part: piercedDrum, on: parapet === null ? 'shaft.top' : 'gallery.floor', wide: head - 2 * setBack, high: drum, foot: 0, ...solid, openings: drumWindows, solid: false } // prettier-ignore
      : null,
    cone: cone ? { part: seamedCone, on: drum ? 'drum.top' : parapet === null ? 'shaft.top' : 'gallery.floor', rise: cone, roof } : null,
    stair:
      door && doorHigh > 0.5 ? { part: stairAround, round: wide, high: doorHigh, from: stairFrom, to: doorTurn, stuff: stairStuff } : null,
  };
};

/** The whole tower, its foot on the joint. Its joints: `gallery`, the floor of its walk; `head`, its highest point; `door`, before it; and `solids`. */
export const greatTower = placedPart(
  'greatTower',
  {
    wide: [14, 1.5, 200, 'm'], // across its foot
    high: [34, 2, 400, 'm'], // to the floor of its gallery
    narrows: [0.96, 0.2, 2],
    sunk: [1, 0, 60, 'm'],
    wall: [null], // its stone
    stuff: ['rubble'],
    bands: [[]], // of `piercedDrum`
    windows: [
      [
        { up: 7, count: 7, wide: 0.28, high: 1.5, stray: 1.6 },
        { up: 22, count: 9, wide: 0.9, high: 2.1, head: 'round', trim: 0xa8745a },
      ],
    ], // in its shaft, rows of `DrumOpenings`
    out: [0.9, 0.05, 10, 'm'], // how far its gallery stands out
    parapet: ['merlons'], // of `galleryRing`; null for no gallery
    drum: [6, 0, 100, 'm'], // how high the wall over the gallery is, 0 for none
    setBack: [1.1, -5, 50, 'm'], // how far that stands back from the shaft's face
    drumWindows: [[{ up: 2, count: 14, wide: 0.8, high: 1.6, head: 'round', trim: 0xa8745a }]],
    cone: [14, 0, 200, 'm'], // 0 for none
    roof: [null], // null, lead
    door: [1.5, 0, 20, 'm'], // how wide; 0 for none
    doorHigh: [3, 0, 100, 'm'], // its sill over the foot
    doorTurn: [0, -7, 7, 'radians'], // from the front towards +x
    stairFrom: [1.1, -40, 40, 'radians'], // where the stair to it begins
    stairStuff: ['wood'],
    parts: [null], // what differs in one of its rows, by its name; null for the row leaves it out
  },
  (into, own) => {
    const made = assemble(into, partsOf(own), { at: own.at, bone: own.bone, seed: own.seed, ...own.parts });
    return {
      gallery: made.gallery?.floor ?? made.shaft.top,
      head: made.cone?.top ?? made.drum?.top ?? made.shaft.top,
      door: made.stair?.landing ?? uprightJoint(own, [0, own.doorHigh, own.wide / 2], {}, own.doorTurn),
      treads: made.stair?.treads ?? [],
      solids: made.shaft.solids,
    };
  },
);
