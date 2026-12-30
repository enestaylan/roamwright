/**
 * Whoever is in one house of the place, for the page that shows it by itself (`building.html`).
 * @module
 */
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { houseMovers } from 'roamwright/motion/towns/house-movers.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { guestsInCourt } from '../center/people.js';
import { guestsOutside } from '../coffee-house/people.js';
import { STANDS } from '../data/coffee-house.js';
import { CENTER, CENTER_STAFF, families } from './center.js';
import { SOUTH_INDOORS, USUALLY } from './indoors-south.js';
import { INDOORS_HERE, STAFF_HERE, USUALLY_TAUGHT } from './indoors.js';
import { HEADSCARVES } from './outdoors.js';
import { CAMPUS_DRESS, CLOTHES } from './people.js';

// In the shopping centre the market and the arcade have separate ways within the same walls.
const PARTS = { center: CENTER },
  STAFF = { ...STAFF_HERE, center: CENTER_STAFF },
  // who is before a house that has its own gardens: the plan's `[0, 0]` in the middle, its ground floor at 0
  OUTSIDE = {
    'coffee-house': () => guestsOutside(() => STANDS.level, { onMap: (x, z) => [x, z], FLOOR: 0 }),
    center: () => guestsInCourt(() => -0.03, { onMap: (x, z) => [x, z], FLOOR: 0, turn: 0 }),
  };
// A file may hold several buildings, each with rows of its own.
const partsOf = (told, which) => told && [Array.isArray(told[0]) ? told[which] : told];

/**
 * @param {string} name Its file's name. @param {object} plan Its plan, where it stands. @param {number} hour The hour the page begins at.
 * @param {number} [which=0] Which building in the file.
 * @returns {object | false} False where nobody is told of yet.
 */
export function peopleOf(name, plan, hour, which = 0) {
  const parts = PARTS[name] ?? partsOf(INDOORS_HERE[name], which),
    all = { plan, hour, without: HEADSCARVES, usual: name in SOUTH_INDOORS ? USUALLY : USUALLY_TAUGHT },
    movers = () => {
      const floors = new Map();
      return [
        ...parts.flatMap((rows, i) => houseMovers({ ...all, rows, floors, staff: i ? undefined : STAFF[name], seed: 7 })),
        ...families.filter(({ file }) => file === name).flatMap(({ rows }) => houseMovers({ plan, rows, hour, floors, seed: 7 })),
        ...(OUTSIDE[name] ? [{ ...createPlacePeople({ ...OUTSIDE[name](), hour }), without: HEADSCARVES }] : []),
      ];
    };
  return parts ? { clothes: CLOTHES, createCrowds: dressedPeople(CAMPUS_DRESS), movers } : false;
}
