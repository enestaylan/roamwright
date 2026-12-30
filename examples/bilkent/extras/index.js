/**
 * What else stands about the campus (`where.js`), and whose it is: two who keep each club's stand and those who stop at it, who sells at a cart and who buys, who is at a bicycle.
 * @module
 */
import { planClubStand } from 'roamwright/geometry/towns/club-stand.js';
import { roundPlacesOf } from 'roamwright/geometry/towns/fitting-room.js';
import { atCart } from 'roamwright/geometry/towns/who-waits.js';
import { CARTS, CLUB_STANDS, ROWS } from './where.js';

const BY_DAY = [[8.5, 0], [9, 1], [18.5, 1], [19.5, 0]]; // prettier-ignore

const framed = ({ turn = 0, ...row }) => ({ pick: 0.4, ...row, turn, ax: Math.cos(turn), az: -Math.sin(turn) });

/** Everything that stands here, as `buildInSquares` takes it. */
export const EXTRA_ROWS = [...ROWS, ...CLUB_STANDS.map(row => ({ ...row, kind: 'clubStand' }))].map(framed);

/** Round places people walk round and no tree is planted in, `r` metres about each. */
export const EXTRA_BLOCKS = EXTRA_ROWS.flatMap(row => roundPlacesOf(row));

const sold = CARTS.map(({ x, z, turn }, i) => atCart({ x, z, yaw: turn }, { seed: i }));

const kept = CLUB_STANDS.map(row => planClubStand(row.stand, row)),
  standsAt = ({ x, z, turn }) => [[x, z, turn]];

/** Who sells at the carts, and the two who keep each club's stand from the morning on, one on a chair behind it, one before it, for `createPosts`. */
export const EXTRA_POSTS = [
  ...sold.map(([{ x, z, yaw }]) => ({ look: 'barista', spots: standsAt({ x, z, turn: yaw }), at: { serve: 3, '': 2, phone: 0.6 }, minutes: [0.4, 1.4], hours: BY_DAY })),
  ...kept.flatMap(({ keepers }, i) => [
    { look: i % 2 ? 'helper' : 'steward', rest: 'sit', spots: standsAt(keepers[0]), at: { write: 1, '': 3, phone: 1 }, minutes: [0.5, 2], hours: BY_DAY },
    { look: i % 2 ? 'steward' : 'helper', spots: standsAt(keepers.find(({ seated }) => !seated)), at: { '': 4, phone: 0.5 }, minutes: [0.6, 2], hours: BY_DAY },
  ]),
]; // prettier-ignore

const isIn = ([x0, z0, x1, z1], { x, z }) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
  spotsOf = places => places.map(({ x, z, turn, yaw = turn }) => ({ x, z, yaw })),
  ownBicycles = EXTRA_ROWS.filter(({ kind }) => kind === 'bicycles').slice(0, 2);

const STAYS = [
  ...kept.flatMap(({ keepers, visitors }) => [
    { spots: spotsOf(keepers.filter(({ seated }) => seated).slice(1)), rest: 'sit', at: { chat: 5, phone: 2, write: 1 }, minutes: [25, 60], busy: 30, hours: BY_DAY },
    { spots: spotsOf(visitors.slice(0, 2)), rest: 'talk', minutes: [2, 6], busy: 14, hours: BY_DAY },
    { spots: spotsOf(visitors.slice(2)), rest: 'wait', minutes: [1, 3], busy: 6, hours: BY_DAY },
  ]),
  ...sold.map(([, ...buyers]) => ({ spots: spotsOf(buyers), rest: 'wait', at: { eat: 2, '': 3 }, minutes: [1.5, 4], busy: 16, hours: BY_DAY })),
  // at the end of a row of hoops, over the lock of one's own
  ...ownBicycles.map(({ x, z, ax, az, count, turn }) => {
    const [along, out] = [count * 0.425 + 0.35, 0.55];
    return { spots: [{ x: x + ax * along - az * out, z: z + az * along + ax * out, yaw: turn - 2.2 }], rest: 'wait', at: { type: 1 }, minutes: [0.7, 1.6], busy: 6, hours: BY_DAY };
  }),
]; // prettier-ignore

/** The stays at these within a part of the campus, `[x0, z0, x1, z1]`, for `createPlacePeople`. */
export const extraStays = within => STAYS.filter(({ spots }) => isIn(within, spots[0]));

/** Where any of these people stands or sits, `x, z` each: no tree is planted there. */
export const EXTRA_SPOTS = [
  ...EXTRA_POSTS.flatMap(({ spots }) => spots.map(([x, z]) => ({ x, z }))),
  ...STAYS.flatMap(({ spots }) => spots.map(({ x, z }) => ({ x, z }))),
];
