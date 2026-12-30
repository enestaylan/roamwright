/**
 * Who is before Bilkent Center by the hour: families and students between the car park and its doors, on the benches of the court, at the tables of the terraces.
 * @module
 */
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import { PLACE_PEOPLE } from 'roamwright/motion/towns/place-people.js';
import { BENCHES, TERRACE } from './outside.js';
import { groundOf } from './place.js';

const TABLE = 0.74, // metres high
  SITS_BACK = 0.1, // metres behind the middle of a chair that one sits
  OUT = [[9.4, 0], [10.2, 0.4], [12.4, 0.9], [15, 0.8], [18, 1], [20.4, 0.7], [22, 0.25], [23, 0]], // prettier-ignore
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

/**
 * Who is before the house, for `createPlacePeople`.
 *
 * @param {(x: number, z: number) => number} groundAt The height of the land, metres.
 * @param {{ onMap: (x: number, z: number) => number[], FLOOR: number, turn: number }} [where] As `./place.js` has them.
 * @returns {object} Its options.
 */
export function guestsInCourt(groundAt, { onMap, FLOOR, turn } = groundOf) {
  const y = FLOOR - 0.03,
    put = ([x, z], more) => {
      const [px, pz] = onMap(x, z);
      return { x: px, z: pz, ...more };
    },
    corners = WAYS.flatMap(({ line }) => line),
    by = (x, z) => [onMap(...corners.reduce((best, at) => (Math.hypot(at[0] - x, at[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? at : best)))]; // prettier-ignore
  const sits = (spots, [x, z], more) => ({ spots, rest: 'sit', at: WARM, minutes: [5, 35], hours: GUESTS, by: by(x, z), ...more });
  return {
    ways: WAYS.map(({ width, line }) => ({ width, line: line.map(at => onMap(...at)) })),
    doors: [
      put([134, 116.4], { yaw: turn, busy: 5 }),
      put([152.8, 122], { yaw: turn - Math.PI / 2, busy: 2 }),
      put([112, 162], { busy: 4 }),
      put([148, 164.5], { busy: 2 }),
      put([212, 145.4], { busy: 1 }),
      put([63, 149], { busy: 1 }),
    ],
    stays: [
      ...TERRACE.map(at => {
        const [, { places }] = tableWithChairs(at, { wide: 0.8, deep: 0.8, chairs: 2, turn: at[2], table: {}, chair: {} });
        return sits(places.map(([x, z, yaw]) => put([x - Math.sin(yaw) * SITS_BACK, z - Math.cos(yaw) * SITS_BACK], { y, yaw: yaw + turn, table: TABLE, aside: 0.45 })), at); // prettier-ignore
      }),
      // on the timber benches, which have no back: two and two, looking the one way
      ...BENCHES.map(
        ([x, z, yaw]) =>
        sits([-0.55, 0.45].map(side => put([x + Math.cos(yaw) * side, z - Math.sin(yaw) * side], { y, yaw: yaw + turn })), [x, z], { at: { chat: 5, phone: 4, drink: 2, read: 1 }, minutes: [2, 9], hours: OUT }), // prettier-ignore
      ),
    ],
    blocks: [...TERRACE.map(at => put(at, { r: 0.9 })), ...BENCHES.map(at => put(at, { r: 0.8 }))],
    heightAt: groundAt,
    manners: { ...PLACE_PEOPLE, together: [0.4, 0.4, 0.2] },
    day: { out: OUT, stay: 0.55 },
    ...{ count: 46, seed: 97 },
  };
}
