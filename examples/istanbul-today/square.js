/**
 * What stands in the square and its streets: cafés' tables under their parasols, the tea garden, bollards, benches, lamps and trees. Where each stands
 * is an estimate from the map and common knowledge of the place, good to a few metres.
 * @module
 */
import { createHash } from 'roamwright/math/numbers/random.js';
import { spansAcross } from 'roamwright/geometry/towns/street-garlands.js';
import { tableSeats } from 'roamwright/geometry/towns/pavement-tables.js';

const hash = createHash(29),
  TAKEN = 0.62; // the share of chairs with somebody on them

const BENT = { chair: 'bent', colour: 0x4b2f1e, seats: 2 },
  SLATS = { chair: 'slats', colour: 0x7a4a2a, form: 'square', size: 0.7, seats: 4 },
  STOOLS = { chair: 'stool', colour: 0x8a6a42, size: 0.5, height: 0.44, seats: 4, isStone: false, top: 0x9a7040, laid: 0.9 },
  NAVY = [[0.02, 0.035, 0.09]],
  RED = [[0.38, 0.03, 0.035]],
  CREAM = [[0.74, 0.7, 0.58]];

// Rows of tables: `from` and `to` are the ends of the first, each further one lies `apart` metres to its right; every so many has a parasol over it, from the `first` on.
const CAFES = [
  {
    from: [-38.2, -50],
    to: [-23.7, -32.5],
    count: 9,
    rows: 1,
    table: BENT,
    parasol: { every: 3, first: 2, colours: NAVY, sides: 4, reach: 1.9 },
  },
  { from: [-18.5, -29.5], to: [-12.6, -34.6], count: 4, rows: 1, table: BENT, parasol: { every: 2, colours: NAVY, sides: 4, reach: 1.9 } },
  { from: [-26.6, -24.7], to: [-20.9, -17.9], count: 5, rows: 1, table: SLATS },
  { from: [12, -41.4], to: [25.5, -39.4], count: 7, rows: 1, table: BENT, parasol: { every: 3, colours: CREAM, sides: 8, reach: 1.5 } },
  {
    from: [31, -8.5],
    to: [31, 6.5],
    count: 6,
    rows: 4,
    apart: -2.7,
    table: SLATS,
    parasol: { every: 1, colours: RED, sides: 4, reach: 1.75 },
  },
  { from: [-34.4, 5.8], to: [-26.5, 3], count: 4, rows: 1, table: STOOLS },
  { from: [20.4, 25.9], to: [26.2, 31.1], count: 4, rows: 1, table: STOOLS },
];

// Places along a line, one so many metres.
function along([x0, z0], [x1, z1], every) {
  const long = Math.hypot(x1 - x0, z1 - z0),
    many = Math.max(1, Math.round(long / every));
  return Array.from({ length: many + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / many, z0 + ((z1 - z0) * i) / many]);
}

const cafes = CAFES.flatMap(({ from, to, count, rows, apart = 0, table, parasol }, café) => {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]],
    long = Math.hypot(dx, dz),
    yaw = Math.atan2(-dz, dx);
  return Array.from({ length: rows * count }, (_, i) => {
    const [row, n] = [Math.floor(i / count), i % count],
      own = café * 100 + i,
      s = n / Math.max(1, count - 1),
      x = from[0] + dx * s - (dz / long) * apart * row + (hash(own, 1) - 0.5) * 0.3,
      z = from[1] + dz * s + (dx / long) * apart * row + (hash(own, 2) - 0.5) * 0.3,
      set = { kind: 'tables', x, z, yaw: yaw + (hash(own, 3) - 0.5) * 0.4, pick: hash(own, 4), ...table };
    // where a table stands under a parasol, its pole stands beside it
    return [
      set,
      ...(parasol && n % parasol.every === (parasol.first ?? 0)
        ? [{ ...parasol, kind: 'parasol', x: x - (dz / long) * 0.55, z: z + (dx / long) * 0.55, yaw }]
        : []),
    ];
  }).flat();
});

const line = (kind, from, to, every, more) => along(from, to, every).map(([x, z]) => ({ kind, x, z, ...more }));

/** The things, as rows for `planMappedQuarter`. */
export const things = [
  ...cafes,
  // the kerb of Büyük Hendek, where cars are to keep off the square
  ...line('bollard', [-19.6, -24.2], [-9.4, -8.4], 1.6),
  ...line('bollard', [-18.2, -26.2], [-8.6, -33.4], 1.6),
  ...[[7.9, -24.6, 2.2], [9.4, -18.2, 1.8], [15.7, -4.6, 1.6], [15.2, 2.4, 1.5], [2.4, -30, 0], [9.6, -28.4, 2.9]].map(([x, z, yaw]) => ({ kind: 'bench', x, z, yaw: yaw + Math.PI })), // prettier-ignore
  ...[[-8.9, -12.8], [13.6, 11.4], [-13.2, -31.2], [5.9, -33.8]].map(([x, z]) => ({ kind: 'bin', x, z })), // prettier-ignore
  // the simit seller's red cart where Büyük Hendek opens on the square, and the chestnut roaster by the old wall
  { kind: 'cart', x: -11.6, z: -27.4, yaw: 2.2, form: { base: 'rings', name: 'SİMİT', paint: 0xa3161a, trim: 0xe0a91f } },
  { kind: 'cart', x: 6.2, z: -27.2, yaw: -0.6, form: { base: 'roaster', name: 'KESTANE' } },
  { kind: 'lamp', x: 9.6, z: -15.2, yaw: -2.2 },
  { kind: 'lamp', x: 13.4, z: -33.6, yaw: 3.1 },
  { kind: 'lamp', x: 16.2, z: 6.9, yaw: -1.7 },
];

/** The trees of the garden and along the old wall. */
export const trees = [
  [16, -24.4, 'heaven'],
  [23.4, -19.4, 'cypress'],
  [24, -4, 'locust'],
  [22.4, 3.2, 'plane'],
  [20.4, 9.6, 'locust'],
  [12.6, -16.4, 'small'],
  [18.4, -13.8, 'plane'],
  [18.2, -5.6, 'small'],
  [20.4, -18.6, 'small'],
  [30.4, -14.6, 'heaven'],
  [38.6, -11.4, 'plane'],
  [40.4, 9.2, 'plane'],
].map(([x, z, species]) => ({ x, z, species }));

/** Two who play the lute before the tower, for whom people stop. */
export const players = [
  { x: 5.4, z: -19.6, yaw: 2.75, role: 'play', look: 'old lute player', home: 1 },
  { x: 6.9, z: -18.9, yaw: 3.3, role: 'play', look: 'lute player', home: 1 },
];
// Waiters between the tables: where, and which way they look.
const WAITERS = [[-34.6, -44.2, 2.4], [-24.6, -21.4, 1.2], [18.6, -38.6, 0.4], [28.9, -1.5, -1.4]]; // prettier-ignore

/**
 * Who stays where they are, for `createOpenWalkers`: those at the cafés' tables and who serves them, the sellers behind their carts and the players.
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @returns {{ x: number, y?: number, z: number, yaw: number, role?: string }[]} Rows of its `seats`.
 */
export const staying = heightAt => [
  ...cafes
    .filter(({ kind }) => kind === 'tables')
    .flatMap(({ yaw, ...set }, table) =>
      tableSeats({ ...set, y: heightAt(set.x, set.z), turn: -yaw }).filter((_, i) => hash(table * 7 + i, 5) < TAKEN),
    ),
  ...things
    .filter(({ kind }) => kind === 'cart')
    .map(({ x, z, yaw }) => ({ x: x - Math.sin(yaw) * 0.85, z: z - Math.cos(yaw) * 0.85, yaw, role: 'sell' })),
  ...players,
  ...WAITERS.map(([x, z, yaw]) => ({ x, z, yaw, role: 'serve', home: 1 })),
];

// What is strung from house to house: bulbs over the café street and Camekan, wires over the lanes.
const STRUNG = [
  { over: ['Büyük Hendek Caddesi'], every: 5.5, skew: 3, up: 6.4, from: 2, to: 44, hangs: { every: 0.7, sag: 0.5 } },
  { over: ['Camekan Sokağı'], every: 7, skew: 3.5, up: 5.2, hangs: { every: 0.7, sag: 0.45 } },
  { over: null, every: 23, up: 8.5, from: 9, hangs: { hangs: 'none', sag: 0.5, thick: 0.012 } },
];

/**
 * The strings of lights and the wires over the streets.
 * @param {{ streets: object[], isHouse: (x: number, z: number) => boolean, heightAt: (x: number, z: number) => number }} town - What they hang in.
 * @returns {object[]} Rows for `buildGarland`.
 */
export const garlandsOf = ({ streets, ...town }) =>
  STRUNG.flatMap(({ over, hangs, ...spans }) =>
    streets
      .filter(({ name, line: [[x, z]] }) =>
        over ? over.includes(name) && Math.hypot(x, z) < 45 : !STRUNG.some(row => row.over?.includes(name)) && Math.hypot(x, z) < 90,
      )
      .flatMap(({ line }) => spansAcross({ line, ...town, ...spans }).map((span, i) => ({ ...span, ...hangs, seed: i }))),
  );
