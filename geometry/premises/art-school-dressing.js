/**
 * The rules by which a school of art, design or architecture is dressed (`dressRoom`): what every house of today has, and along its corridors, in its halls and on its stairs the work of
 * its students, pinned up, framed, on plinths; lockers and benches between; and no long wall left bare in any room.
 *
 * ```js
 * import { artSchoolDressing } from 'roamwright/geometry/premises/art-school-dressing.js';
 *
 * const style = { dressing: artSchoolDressing({ texts: ['Life drawing\nTuesday 18.00\nstudio 214'] }) }; // of a building's plan
 * ```
 *
 * @level place
 * @need the corridors, halls and stairs of a school of art hung with work, with no long bare wall in the house
 * @module
 */
import { DRESSINGS } from './room-dressing.js';

const { today } = DRESSINGS,
  FIRST = today.findIndex(({ at }) => at === 'wall'), // what belongs to the doors and the windows comes before it
  DESKS = ['office', 'meetingRoom'],
  TAUGHT = ['seminarRoom', 'classroom', 'computerRoom'],
  WORK = ['castOnPlinth', 'modelOnPlinth', 'pinUpWall', 'planChest'],
  SHEET = { broad: 0, mount: 0 };

const picture = (shows, wide, high, rule) => ({ thing: 'framedPicture', at: 'wall', joint: 'middle', up: 1.58, ...rule, told: { shows, wide, high, ...rule.told } }),
  pinned = (wide, rule) => ({ thing: 'pinUpWall', at: 'wall', up: 0.85, ...rule, told: { wide, ...rule.told } }); // prettier-ignore

/**
 * The list of them, for a house's `style.dressing`.
 *
 * @param {{ texts?: string[], work?: boolean }} [o] `texts`, notices on its boards, rows parted by \n.
 *   `work: false` leaves out casts, models and what is pinned up, for a house where one only hears lectures.
 * @returns {import('./room-dressing.js').Dressing[]}
 */
export const artSchoolDressing = ({ texts = [], work = true } = {}) =>
  [
    ...today.slice(0, FIRST),
    // where one goes and waits: what is large before what is small
    { thing: 'castOnPlinth', at: 'corner', in: 'ways', lies: true, beside: 0.15, most: 1, chance: 0.6 },
    { thing: 'sortingBins', at: 'wall', in: 'ways', lies: true, most: 1, chance: 0.7 },
    { thing: 'lockers', at: 'wall', in: 'ways', lies: true, every: 17, chance: 0.75 },
    { thing: 'modelOnPlinth', at: 'wall', in: 'ways', lies: true, every: 11, chance: 0.8 },
    { thing: 'paddedBench', at: 'wall', in: 'ways', lies: true, every: 9, chance: 0.85 },
    { thing: 'noticeBoard', at: 'wall', in: 'ways', every: 13, up: 0.95, told: { wide: 1.8, texts } },
    pinned(2.4, { in: 'ways', every: 6 }),
    picture('poster', 0.7, 1, { in: 'ways', every: 6, chance: 0.8, told: SHEET }),
    picture('land', 0.9, 0.65, { in: 'ways', every: 6.5, chance: 0.8 }),
    { thing: 'pottedPlant', at: 'corner', in: 'ways', lies: true, beside: 0.02, most: 2, chance: 0.6, told: { wide: 0.5 } },
    { thing: 'wallClock', at: 'wall', in: 'ways', most: 1, up: 2.3, chance: 0.6 },
    // rooms of desks: shelves and what hangs over them
    { thing: 'bookcase', at: 'wall', in: DESKS, lies: true, every: 4, most: 3, chance: 0.7 },
    { thing: 'planChest', at: 'wall', in: DESKS, lies: true, most: 1, chance: 0.5 },
    { thing: 'modelOnPlinth', at: 'corner', in: [...DESKS, 'seminarRoom'], lies: true, beside: 0.1, most: 1, chance: 0.6 },
    { thing: 'pottedPlant', at: 'corner', in: [...DESKS, ...TAUGHT], lies: true, beside: 0.02, most: 1, chance: 0.6, told: { wide: 0.4 } },
    { thing: 'pegRail', at: 'corner', in: [...DESKS, ...TAUGHT], beside: 0.25, up: 1.65, most: 1, told: { wide: 0.6 } },
    pinned(2, { in: [...DESKS, ...TAUGHT], every: 5, most: 3 }),
    picture('plan', 0.84, 0.6, { in: [...DESKS, ...TAUGHT], every: 4, chance: 0.7 }),
    ...today.slice(FIRST).filter(({ bare }) => !bare),
    // and wherever a wall is still bare; on the way sooner than in a room
    picture('sketch', 0.5, 0.7, { in: 'ways', bare: 1.3, chance: 0.6, told: SHEET }),
    picture('fields', 0.5, 0.5, { in: 'ways', bare: 1.3 }),
    pinned(1.8, { bare: 3, chance: 0.45 }),
    picture('sketch', 0.6, 0.84, { bare: 2, chance: 0.5, told: SHEET }),
    picture('fields', 0.7, 0.7, { bare: 2 }),
  ].filter(({ thing }) => work || !WORK.includes(thing));
