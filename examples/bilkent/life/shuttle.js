/**
 * The campus shuttle: two white buses that go round the ring all day, and who waits for them.
 * @module
 */
import { createBusLine } from 'roamwright/motion/towns/bus-line.js';
import { createLineBuses } from 'roamwright/rendering/vehicles/line-buses.js';
import { RING, STOPS, waitingAt } from '../stops.js';

const WHITE = 0xe4e5e0,
  AT_STOP = { chat: 3, phone: 5, read: 1, drink: 1 },
  PLATES = ['06 ZWK 41', '06 YXV 73'], // the city's number first; no plate of the country has a W or an X, so these are nobody's
  TWOS = 2; // so many sit or stand together at most

/**
 * Sets the buses going.
 *
 * @param {(x: number, z: number) => number} groundAt The ground's height, metres.
 * @param {() => Iterable<object>} onFoot Whoever is about.
 * @returns {ReturnType<typeof createBusLine>}
 */
export const startShuttle = (groundAt, onFoot) =>
  createBusLine({ line: RING, stops: STOPS, count: 2, right: 1.85, heightAt: groundAt, onFoot, seed: 4 });

/**
 * Draws them.
 *
 * @param {object} world What `createWorld` hands to `build`: the group they stand in (`worldGroup`) and who makes their forms (`workers`).
 * @param {object} uniforms What windows share. @param {ReturnType<typeof createBusLine>} shuttle
 * @returns {ReturnType<typeof createLineBuses>}
 */
export const showShuttle = ({ worldGroup: group, workers }, uniforms, { buses }) =>
  createLineBuses({ group, uniforms, buses, paint: WHITE, says: 'RING', plates: PLATES, workers });

/**
 * Who waits at a stop, for `stays` of `createPlacePeople`.
 *
 * @param {number} nth Which of `STOPS`. @param {number} door The number of the door they wait for. @param {(x: number, z: number) => number} groundAt The ground's height, metres.
 * @returns {object[]}
 */
export function waitForBus(nth, door, groundAt) {
  const { sits, stands } = waitingAt(STOPS[nth]),
    own = { door, roofed: true, minutes: [2, 6], busy: 7 },
    pairs = spots => Array.from({ length: Math.ceil(spots.length / TWOS) }, (_, i) => spots.slice(i * TWOS, (i + 1) * TWOS));
  return [
    ...pairs(sits.map(({ at, ...spot }) => ({ ...spot, y: groundAt(...at) }))).map(spots => ({ ...own, spots, rest: 'sit', at: AT_STOP })),
    ...stands.filter((_, i) => i % 3 === 0).map(({ x, z, yaw }, i) => ({ ...own, spots: [{ x, z, yaw }], rest: i % 2 ? 'wait' : 'phone' })),
  ];
}
