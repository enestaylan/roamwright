/**
 * The rules by which a school of art, design or architecture is dressed (`dressRoom`): what every house of today has, and along its corridors, in its halls and on its stairs the work of
 * its students, pinned up, framed, on plinths; lockers and benches between; and no long wall left bare in any room.
 *
 * ```js
 * import { artSchoolDressing, underStairs } from 'roamwright/geometry/premises/art-school-dressing.js';
 *
 * const style = { dressing: artSchoolDressing({ texts: ['Life drawing\nTuesday 18.00\nstudio 214'] }) }; // of a building's plan
 * const passage = { dressing: artSchoolDressing({ waiting: { wide: 1.8 } }) }; // short benches before the display stands
 * const stairs = { things: underStairs([4.2, 6.5]) }; // of the ground floor's words for the room of its stairs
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
 * @param {{ texts?: string[], work?: boolean, waiting?: object }} [o] `texts`, notices on its boards, rows parted by \n.
 *   `work: false` leaves out casts, models and what is pinned up, for a house where one only hears lectures.
 *   `waiting` reserves space for benches with these options and a fire point before hanging the students' work.
 * @returns {import('./room-dressing.js').Dressing[]}
 */
export const artSchoolDressing = ({ texts = [], work = true, waiting } = {}) =>
  [
    ...today.slice(0, FIRST),
    // Keep the first usable stretches for people. Short walls between doors seldom have room after the displays go in.
    ...(waiting
      ? [
          { thing: 'paddedBench', at: 'wall', in: 'ways', lies: true, most: 2, told: waiting },
          { thing: 'extinguisher', at: 'wall', in: 'ways', most: 1 },
          { thing: 'noticeBoard', at: 'wall', in: 'ways', most: 1, up: 1.02, told: { wide: 1.6, texts } },
          { thing: 'bladePlant', at: 'wall', in: 'ways', lies: true, most: 1 },
          { thing: 'wallSocket', at: 'wall', in: 'ways', most: 3, up: 0.35, told: { from: 0, fields: 1 } },
        ]
      : []),
    // where one goes and waits: what is large before what is small
    { thing: 'castOnPlinth', at: 'corner', in: 'ways', lies: true, beside: 0.15, most: 1, chance: 0.6 },
    { thing: 'sortingBins', at: 'wall', in: 'ways', lies: true, most: 1, chance: waiting ? 1 : 0.7 },
    { thing: 'lockers', at: 'wall', in: 'ways', lies: true, every: 17, chance: 0.75 },
    { thing: 'modelOnPlinth', at: 'wall', in: 'ways', lies: true, every: 11, chance: 0.8 },
    ...(waiting
      ? []
      : [
          { thing: 'paddedBench', at: 'wall', in: 'ways', lies: true, every: 9, chance: 0.85 },
          { thing: 'noticeBoard', at: 'wall', in: 'ways', every: 13, up: 0.95, told: { wide: 1.8, texts } },
        ]),
    pinned(2.4, { in: 'ways', every: 6 }),
    picture('poster', 0.7, 1, { in: 'ways', every: 6, chance: 0.8, told: SHEET }),
    picture(['land', 'stillLife'], 0.9, 0.65, { in: 'ways', every: 6.5, chance: 0.8 }),
    { thing: 'pottedPlant', at: 'corner', in: 'ways', lies: true, beside: 0.02, most: 2, chance: 0.6, told: { wide: 0.5 } },
    { thing: 'wallClock', at: 'wall', in: 'ways', most: 1, up: 2.3, chance: waiting ? 1 : 0.6 },
    // rooms of desks: shelves and what hangs over them
    { thing: 'bookcase', at: 'wall', in: DESKS, lies: true, every: 4, most: 3, chance: 0.7 },
    { thing: 'planChest', at: 'wall', in: DESKS, lies: true, most: 1, chance: 0.5 },
    { thing: 'modelOnPlinth', at: 'corner', in: [...DESKS, 'seminarRoom'], lies: true, beside: 0.1, most: 1, chance: 0.6 },
    { thing: 'pottedPlant', at: 'corner', in: [...DESKS, ...TAUGHT], lies: true, beside: 0.02, most: 1, chance: 0.6, told: { wide: 0.4 } },
    { thing: 'pegRail', at: 'corner', in: [...DESKS, ...TAUGHT], beside: 0.25, up: 1.65, most: 1, told: { wide: 0.6 } },
    pinned(2, { in: [...DESKS, ...TAUGHT], every: 5, most: 3 }),
    picture(['plan', 'elevation', 'axonometric'], 0.84, 0.6, { in: [...DESKS, ...TAUGHT], every: 4, chance: 0.7 }),
    ...today
      .slice(FIRST)
      .filter(
        ({ bare, thing, in: where }) => !bare && !(waiting && where === 'ways' && (thing === 'extinguisher' || thing === 'wallSocket')),
      ),
    // and wherever a wall is still bare; on the way sooner than in a room
    picture(['sketch', 'figure'], 0.5, 0.7, { in: 'ways', bare: 1.3, chance: 0.6, told: SHEET }),
    picture('fields', 0.5, 0.5, { in: 'ways', bare: 1.3 }),
    pinned(1.8, { bare: 3, chance: 0.45 }),
    picture(['sketch', 'figure'], 0.6, 0.84, { bare: 2, chance: 0.5, told: SHEET }),
    picture('fields', 0.7, 0.7, { bare: 2 }),
  ].filter(({ thing }) => work || !WORK.includes(thing));

/**
 * What such a school puts under its stairs until the next exhibition: blocks to show things on, boxes, stools, a trolley.
 *
 * @param {number[]} middle `[x, z]` of the room under the flight, in the plan's metres: a metre across and three along.
 * @param {number} [turn=0] The way it lies, radians: along z at 0.
 * @returns {object[]} Rows for the `things` of the stairs' room.
 */
export const underStairs = ([x, z], turn = 0) =>
  [
    ['plinth', -0.45, -1.15, 0, { high: 1 }],
    ['plinth', 0.05, -1.1, 0.2, { high: 0.7 }],
    ['plinth', -0.2, -0.6, -0.1, { high: 0.45, wide: 0.5 }],
    ['crate', -0.35, 0, 0.1],
    ['crate', 0.3, 0.1, 0.4],
    ['stool', -0.45, 0.6, 0],
    ['stool', 0, 0.7, 1],
    ['highStool', 0.4, 0.62, 2],
    ['bucket', 0.5, -0.4, 0],
    ['trolley', 0, 1.25, 1.5],
  ].map(([thing, u, v, yaw, told]) => ({
    ...{ thing, ...told },
    places: [[x + u * Math.cos(turn) + v * Math.sin(turn), z - u * Math.sin(turn) + v * Math.cos(turn), turn + yaw]],
  }));
