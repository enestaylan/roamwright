/**
 * Who is before Bilkent Center by the hour: families and students between the car park and its doors, on the benches of the court, at the tables of the terraces.
 * @module
 */
import { terraceGuests } from 'roamwright/motion/towns/terrace-guests.js';
import { PLACE_PEOPLE } from 'roamwright/motion/towns/place-people.js';
import { BENCHES, PLANTERS, TABLES } from './outside.js';
import { groundOf } from './place.js';

const OUT = [[9.4, 0], [10.2, 0.4], [12.4, 0.9], [15, 0.8], [18, 1], [20.4, 0.7], [22, 0.25], [23, 0]], // prettier-ignore
  GUESTS = [[10, 0], [11, 0.4], [12.6, 0.9], [15, 0.7], [18.4, 1], [21, 0.6], [22.4, 0]], // prettier-ignore
  WARM = { drink: 5, chat: 5, eat: 4, phone: 3, read: 1 };

// Over the court from the cars to the gable, along the cafés and before the restaurants, in the plan's metres
const WAYS = [
  { width: 4, line: [[134, 118.6], [133, 128], [128, 138], [119, 149], [112, 162]] }, // prettier-ignore
  { width: 3, line: [[133, 128], [142, 125], [150.8, 122]] }, // prettier-ignore
  { width: 3, line: [[128, 138], [142, 145], [160, 145.4], [184, 145.2], [212, 145.4]] }, // prettier-ignore
  { width: 2.6, line: [[128, 138], [115, 136.6], [101, 137.6], [86, 136.4], [74, 137]] }, // prettier-ignore
  { width: 2.6, line: [[119, 149], [96, 149], [74, 149], [63, 149]] }, // prettier-ignore
  { width: 2.4, line: [[142, 145], [146, 156], [148, 164.5]] }, // prettier-ignore
];

const COURT = {
  ways: WAYS,
  doors: [
    { at: [134, 116.4], yaw: 0, busy: 5 },
    { at: [152.8, 122], yaw: -Math.PI / 2, busy: 2 },
    { at: [112, 162], busy: 4 },
    { at: [148, 164.5], busy: 2 },
    { at: [212, 145.4], busy: 1 },
    { at: [63, 149], busy: 1 },
  ],
  tables: TABLES,
  table: { stay: { at: WARM, minutes: [5, 35], hours: GUESTS } },
  benches: BENCHES,
  bench: { back: 0, offsets: [-0.55, 0.45], stay: { at: { chat: 5, phone: 4, drink: 2, read: 1 }, minutes: [2, 9], hours: OUT } },
};

/**
 * Who is before the house, for `createPlacePeople`.
 *
 * @param {(x: number, z: number) => number} groundAt The height of the land, metres.
 * @param {{ onMap: (x: number, z: number) => number[], FLOOR: number, turn: number }} [where] As `./place.js` has them.
 * @returns {object} Its options.
 */
export function guestsInCourt(groundAt, { onMap, FLOOR, turn } = groundOf) {
  const { blocks, ...guests } = terraceGuests({ ...COURT, onMap, turn, y: FLOOR - 0.03 }),
    planters = PLANTERS.map(([x, z]) => onMap(x, z)).map(([x, z]) => ({ x, z, r: 0.85 }));
  return {
    ...guests,
    blocks: [...blocks, ...planters],
    heightAt: groundAt,
    manners: { ...PLACE_PEOPLE, together: [0.4, 0.4, 0.2] },
    day: { out: OUT, stay: 0.55 },
    ...{ count: 46, seed: 97 },
  };
}
