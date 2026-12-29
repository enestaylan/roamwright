/**
 * What else stands about the campus (`where.js`), built, and whose it is: two who keep each club's stand and those who stop at it, who sells at a cart and who buys, who is at a bicycle.
 * @module
 */
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { planClubStand } from 'roamwright/geometry/towns/club-stand.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { atCart } from 'roamwright/geometry/towns/who-waits.js';
import { CARTS, CLUB_STANDS, ROWS } from './where.js';

const BY_DAY = [[8.5, 0], [9, 1], [18.5, 1], [19.5, 0]], // prettier-ignore
  SQUARE = 56, // metres of ground whose things are drawn in one
  /** How much ground each kind takes, `[along, before it, behind it, high]` from its place, metres; people walk round it, and nobody walks through it. */
  TAKES = {
    cart: [0.95, 0.5, 0.5, 2],
    featherFlag: [0.4, 0.4, 0.4, 3],
    postNotice: [0.2, 0.2, 0.2, 1.6],
    bicycles: [0.9, 0.9, 0.9, 1],
    bicycle: [0.8, 0.3, 0.3, 1],
    kickScooters: [0.5, 0.6, 0.6, 1.1],
    scooters: [0.7, 0.9, 0.9, 1.1],
    hydrant: [0.2, 0.2, 0.2, 0.7],
    cabinet: [0.65, 0.25, 0.25, 1.35],
    transformer: [1.95, 1.5, 1.5, 2.65],
    binCage: [1.5, 0.8, 0.8, 1.75],
    skip: [1.3, 0.8, 0.8, 1.3],
    ashPost: [0.15, 0.15, 0.15, 1],
    chargingPost: [0.3, 0.2, 0.2, 1.55],
    cashMachine: [0.5, 0.35, 0, 2.1],
    returnBox: [0.36, 0.72, 0, 1.3],
    vendingMachine: [0.46, 0.83, 0, 1.8],
    parcelLockers: [1.4, 0.7, 0, 2.3],
  };

const framed = ({ turn = 0, ...row }) => ({ pick: 0.4, ...row, turn, ax: Math.cos(turn), az: -Math.sin(turn) }),
  rows = ROWS.map(framed),
  stands = CLUB_STANDS.map(row => ({ ...row, plan: planClubStand(row.stand, row) }));

/** Everything that stands here, as `buildFitting` takes it but for its height. */
export const EXTRA_ROWS = [...rows, ...stands.map(({ plan: _plan, ...row }) => framed({ ...row, kind: 'clubStand' }))];

// a row's ground from its middle, as metres along it and out of it
const pointOf = ({ x, z, ax, az }, along, out) => [x + ax * along - az * out, z + az * along + ax * out],
  // hoops stand in a row, as many as there are
  halfOf = row => (row.kind === 'bicycles' ? (row.count * 0.85) / 2 : row.kind === 'kickScooters' ? row.count * 0.28 : TAKES[row.kind][0]);

function blocksOf(row) {
  if (row.kind === 'polesBanner') return [-1, 1].map(side => pointOf(row, side * (row.long / 2 + 0.32), 0)).map(([x, z]) => ({ x, z, r: 0.45 })); // prettier-ignore
  const [, before, behind] = TAKES[row.kind],
    half = halfOf(row),
    deep = (before + behind) / 2,
    count = Math.max(1, Math.ceil(half / Math.max(0.5, deep)));
  return Array.from({ length: count }, (_, i) => {
    const [x, z] = pointOf(row, ((i + 0.5) / count - 0.5) * 2 * half, (before - behind) / 2);
    return { x, z, r: Math.hypot(half / count, deep) * 0.92 + 0.12 };
  });
}

/** Round places people walk round, `r` metres about each. */
export const EXTRA_BLOCKS = [...rows.flatMap(blocksOf), ...stands.flatMap(({ plan }) => plan.blocks)];

const sold = CARTS.map(({ x, z, turn }, i) => atCart({ x, z, yaw: turn }, { seed: i }));

/** Who sells at the carts, for `createPosts`. */
export const EXTRA_POSTS = sold.map(([seller]) => ({
  ...{
    look: 'barista',
    spots: [[seller.x, seller.z, seller.yaw]],
    at: { serve: 3, '': 2, phone: 0.6 },
    minutes: [0.4, 1.4],
    hours: BY_DAY,
  },
}));

const isIn = ([x0, z0, x1, z1], { x, z }) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
  spotsOf = places => places.map(({ x, z, turn, yaw = turn }) => ({ x, z, yaw })),
  ownBicycles = rows.filter(({ kind }) => kind === 'bicycles').slice(0, 2);

const STAYS = [
  ...stands.flatMap(({ plan: { keepers, visitors } }) => [
    // there from the morning to the evening: whoever gets up is soon followed by another of the club
    { spots: spotsOf(keepers.filter(({ seated }) => seated)), rest: 'sit', at: { chat: 5, phone: 2, write: 1 }, minutes: [25, 60], busy: 40, hours: BY_DAY },
    { spots: spotsOf([keepers.find(({ seated }) => !seated), visitors[2]]), rest: 'talk', minutes: [3, 9], busy: 14, hours: BY_DAY },
    { spots: spotsOf(visitors.slice(0, 2)), rest: 'talk', minutes: [1.5, 5], busy: 12, hours: BY_DAY },
  ]),
  ...sold.map(([, ...buyers]) => ({ spots: spotsOf(buyers), rest: 'wait', at: { eat: 2, '': 3 }, minutes: [0.6, 2], busy: 14, hours: BY_DAY })),
  // at the end of a row of hoops, over the lock of one's own
  ...ownBicycles.map(row => {
    const [x, z] = pointOf(row, halfOf(row) + 0.35, 0.55);
    return { spots: [{ x, z, yaw: row.turn - 2.2 }], rest: 'wait', at: { type: 1 }, minutes: [0.5, 1.2], busy: 5, hours: BY_DAY };
  }),
]; // prettier-ignore

/** The stays at these within a part of the campus, `[x0, z0, x1, z1]`, for `createPlacePeople`. */
export const extraStays = within => STAYS.filter(({ spots }) => isIn(within, spots[0]));

/**
 * Builds all of it.
 *
 * @param {(x: number, z: number) => number} groundAt The ground's height, metres.
 * @returns {{ squares: CityFaces[], solids: object[], placed: { row: object, blocks: { x: number, z: number, r: number }[] }[] }} The faces by squares of ground, so that those out of sight are not
 *   drawn, `solids` as `addHouses` takes them, and each row with the round places of the ground it takes.
 */
export function buildExtras(groundAt) {
  const squares = new Map();
  for (const row of EXTRA_ROWS) {
    const key = `${Math.floor(row.x / SQUARE)},${Math.floor(row.z / SQUARE)}`;
    if (!squares.has(key)) squares.set(key, new CityFaces());
    buildFitting(squares.get(key), { ...row, y: groundAt(row.x, row.z) });
  }
  const box = (row, [[u0, u1], [out0, out1], high]) => {
    const y = groundAt(row.x, row.z);
    return { points: [[u0, out0], [u0, out1], [u1, out1], [u1, out0]].map(([u, out]) => pointOf(row, u, out)), y0: y - 1, y1: y + high };
  }; // prettier-ignore
  const solids = EXTRA_ROWS.flatMap(row => {
    if (row.kind === 'clubStand') return [box(row, [[-0.82 * (row.stand.tables ?? 1), 0.82 * (row.stand.tables ?? 1)], [-0.36, 0.36], 0.8])];
    if (row.kind === 'polesBanner') return [-1, 1].map(side => box(row, [[side * (row.long / 2 + 0.32) - 0.2, side * (row.long / 2 + 0.32) + 0.2], [-0.2, 0.2], 3]));
    const [, before, behind, high] = TAKES[row.kind],
      half = halfOf(row);
    return [box(row, [[-half, half], [-behind, before], high])];
  }); // prettier-ignore
  const placed = [
    ...rows.map(row => ({ row, blocks: blocksOf(row) })),
    ...stands.map(({ plan, ...row }) => ({ row: { ...row, kind: 'clubStand' }, blocks: plan.blocks })),
  ];
  return { squares: [...squares.values()], solids, placed };
}
