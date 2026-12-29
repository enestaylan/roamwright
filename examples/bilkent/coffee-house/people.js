/**
 * Who is in the coffee house by the hour: guests at its tables, the line before the till and those behind the counter.
 * @module
 */
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { BEHIND, QUEUE } from './inside.js';
import { outsideTables, walked } from './outside.js';
import { groundOf } from './place.js';

/** How many of its chairs are taken by the hour, `[hour, share]`. */
export const GUESTS = [[7.3, 0], [8, 0.35], [9.5, 0.6], [12.5, 0.85], [15.5, 1], [18, 0.9], [21, 0.7], [23, 0.35], [23.9, 0]]; // prettier-ignore
const LINE = [[7.3, 0], [8.2, 1], [10, 0.5], [12.6, 1], [14, 0.5], [16, 0.9], [19, 0.6], [22.5, 0.2], [23.5, 0]], // prettier-ignore
  STAFF = [[7, 0], [7.1, 1], [23.9, 1], [24, 0]], // prettier-ignore
  // round the ring of columns, past the corner of the store, and into the wing
  along = [
    [[0.3, -4.3], [-2.75, -2.9], [-3.45, -1.4], [-3.72, -0.35], [-3.2, 0.62], [-2.62, 1.45], [-1.5, 2.8], [0, 4.2], [2.6, 2.75], [4.2, 0], [3, -3], [0.3, -4.3]], // prettier-ignore
    [[4.2, 0], [6.3, 0.95], [8.5, 1.55]], // prettier-ignore
    [[-2.75, -2.9], [-3.7, -4.2]], // prettier-ignore
  ];

/** Who sits, waits and goes about in its hall by the hour, as `peopleIndoors` takes them. */
export const rows = [
  {
    room: 'hall',
    does: { drink: 5, chat: 5, type: 3, read: 2, phone: 3 },
    share: 0.62,
    minutes: [10, 60],
    seats: ['chair', 'sofa'],
    hours: GUESTS,
    along,
  },
  { room: 'hall', does: 'wait', line: QUEUE, serves: 28, many: 4, hours: LINE },
];

/** Posts of `housePosts`. */
export const staff = BEHIND.map(post => ({ look: 'barista', ...post, hours: STAFF }));

// ── Out of doors: from the main door over the veranda, down the ramp to the drive, to the garden in front and round the wing to the one behind ──
const WAYS = [
    [[1.75, -8.3], [3.4, -9.5], [6.6, -10.35]], // prettier-ignore
    [[6.6, -10.35], [7.2, -9.3], [6.9, -7.2], [6.9, -5.3], [7.4, -4.8]], // prettier-ignore
    [[6.6, -10.35], [7.09, -10.85], [9.73, -17.55], [10, -18.4]], // prettier-ignore
    [[10, -18.4], [4.6, -17.5], [2, -17.3], [-1.4, -15.7], [-4.9, -12.2], [-8, -12.6]], // prettier-ignore
    [[10, -18.4], [11.2, -15.6], [12.7, -10.8], [12.4, -6.4], [12.6, -2], [12.6, 3.4], [11.2, 7.4], [6.6, 8.2], [3.2, 10], [-0.4, 10.4]], // prettier-ignore
    [[10, -18.4], [14.5, -21.4], [21, -23.4]], // prettier-ignore
  ],
  TABLE = 0.74, // metres high
  SITS_BACK = 0.1, // metres behind the middle of a chair that one sits
  NEAR_TABLE = 0.62;

const nearestWay = (x, z) =>
  WAYS.flat().reduce((best, at) => (Math.hypot(at[0] - x, at[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? at : best));

/**
 * Who is on the veranda and in the gardens, for `createPlacePeople`.
 *
 * @param {(x: number, z: number) => number} groundAt The height of the land, metres.
 * @param {{ onMap: (x: number, z: number) => number[], FLOOR: number }} [where] As `./place.js` has them.
 * @returns {object} Its options.
 */
export function guestsOutside(groundAt, { onMap, FLOOR } = groundOf) {
  const { ramp, veranda } = walked,
    [ax, az] = ramp.from,
    [dx, dz] = [ramp.to[0] - ax, ramp.to[1] - az],
    long = Math.hypot(dx, dz),
    [ox, oz] = onMap(0, 0),
    door = ([x, z], yaw, more) => {
      const [px, pz] = onMap(x, z);
      return { x: px, z: pz, yaw, ...more };
    };
  return {
    ways: WAYS.map(line => ({ line: line.map(([x, z]) => onMap(x, z)), width: 1.1 })),
    doors: [
      door([1.26, -6.97], 0.402 + Math.PI, { busy: 3 }),
      door([-9, -11.6], undefined, { busy: 1 }),
      door([21, -23.4], undefined, { busy: 2 }),
    ],
    stays: outsideTables.flatMap(({ x, z, y, chairs }) =>
      [chairs.slice(0, 2), chairs.slice(2)]
        .filter(pair => pair.length)
        .map(pair => ({
          spots: pair.map(([px, pz, yaw]) => {
            const [sx, sz] = onMap(px - Math.sin(yaw) * SITS_BACK, pz - Math.cos(yaw) * SITS_BACK);
            return { x: sx, z: sz, y: FLOOR + y, yaw, table: TABLE, aside: 0.45 };
          }),
          ...{ rest: 'sit', at: { drink: 5, chat: 5, phone: 3, read: 1, type: 1 }, minutes: [8, 45], roofed: y === 0, hours: GUESTS },
          by: [onMap(...nearestWay(x, z))],
        })),
    ),
    blocks: outsideTables.map(({ x, z }) => {
      const [px, pz] = onMap(x, z);
      return { x: px, z: pz, r: NEAR_TABLE };
    }),
    heightAt(x, z) {
      const [u, v] = [x - ox, z - oz];
      if (insidePolygon(veranda, u, v)) return FLOOR;
      const along = ((u - ax) * dx + (v - az) * dz) / long,
        aside = Math.abs((u - ax) * dz - (v - az) * dx) / long;
      return aside < 0.8 && along > 0 && along < long + 0.6 ? FLOOR + groundOf.LEVEL * (1 - Math.min(1, along / long)) : groundAt(x, z);
    },
    day: { out: GUESTS, stay: 0.8 },
    ...{ count: 22, seed: 91 },
  };
}

/** The cats of the house: one that sleeps on the veranda, one about the back garden. */
export const cats = [
  { kind: 'cat', coat: 0xd9b48a, places: [[3.2, 13.6, 0.6, 'lie', 260], [-0.6, 13.4, 2.2, 'sit', 90]] }, // prettier-ignore
  { kind: 'cat', coat: 0x55534f, places: [[11.6, -13, 0.9, 'sit', 120], [16.8, -8.4, 4.2, 'lie', 240]] }, // prettier-ignore
].map(({ places, ...cat }) => ({
  ...cat,
  places: places.map(([u, v, yaw, rest, seconds]) => {
    const [x, z] = groundOf.onMap(u, v);
    return { x, z, yaw, rest, seconds };
  }),
}));
