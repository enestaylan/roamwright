/**
 * Birds as breeds: a kind of bird is told by how it differs from one that is there, in a few words, and whoever takes a bird's name takes it: a figure, a
 * flock, a herd, a single wing.
 *
 * ```js
 * import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('creature', 'ledge crow', {
 *   title: 'Ledge crow',
 *   breed: { like: 'crow', size: 1.1, tail: 0.24, bill: { length: 0.07 } }, // metres; of a bill or a plumage only what differs
 *   coat: { color: 0x20242c, belly: 0x8d8a84, leg: 0xa8423c },
 * });
 * const wingspan = birdKind('ledge crow').span; // metres
 * ```
 *
 * @level part
 * @need a kind of bird of my own
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { toldKind } from '../../runtime/kinds/kinds.js';
import { NO_ANIMAL_OPTIONS } from './animal-options.js';
import { birdFrame } from './bird-frame.js';
import { BIRD_KINDS } from './bird-kinds.js';
import { FEATHER_COLOURS, PLUMAGE_WORDS } from './bird-plumage.js';

/**
 * Birds that are told by another, as a world tells its own: rows as `defineKind('creature', …)` takes them. Their measures are the middle of the ranges in the
 * sources of bird-kinds.js; the shapes of bill and head are estimates.
 */
export const BIRD_BREEDS = Object.freeze({
  sparrow: {
    title: 'sparrow',
    breed: {
      ...{
        like: 'starling',
        mass: 0.03,
        span: 0.235,
        wing: 0.077,
        chord: 0.052,
        area: 0.0098,
        hand: 'round',
        tail: 0.054,
        tailWide: 0.011,
        trunk: 0.055,
      },
      ...{ head: [0.0205, 0.0098, 0.0106], neck: 0.013, bill: { length: 0.0125, depth: 0.0082, width: 0.0076, hook: 0.12, gonys: 0.1 } },
      ...{ tarsus: 0.019, toe: 0.02, shank: 0.013, stand: 0.62, carry: 0.55, stout: 1.3, neckWide: 0.86, air: 11, gait: 'hop' },
    },
    coat: {
      ...{
        color: 0x86705a,
        back: 0x6f5740,
        belly: 0xb3a998,
        throat: 0xa0968a,
        head: 0x695040,
        wing: 0x72563c,
        flight: 0x3d3228,
        tail: 0x43352a,
      },
      ...{ rump: 0x84786a, under: 0xb0a594, fringe: 0xa48a6c, edge: 0.75, shine: 0, horn: 0x3b342e, leg: 0xa37a62, iris: 0x24160e },
    },
  },
  duck: {
    title: 'duck',
    breed: {
      ...{
        like: 'gull',
        mass: 1.1,
        span: 0.89,
        wing: 0.27,
        chord: 0.15,
        area: 0.095,
        secondaries: 11,
        tail: 0.088,
        tailWide: 0.036,
        trunk: 0.27,
      },
      ...{
        head: [0.066, 0.0215, 0.0265],
        neck: 0.085,
        neckWide: 0.6,
        bill: { length: 0.05, depth: 0.022, width: 0.0235, hook: 0.1, gonys: 0, flat: 1 },
      },
      ...{
        tarsus: 0.043,
        toe: 0.055,
        shank: 0.03,
        stand: 0.14,
        carry: 0.92,
        stout: 1.38,
        dihedral: 0.06,
        droop: 0.08,
        air: 18,
        habit: 'row',
      },
    },
    coat: {
      ...{
        color: 0x9a7b56,
        back: 0x5f4832,
        belly: 0xa98f6c,
        throat: 0xb59c78,
        neck: 0x8d714f,
        head: 0x86694a,
        wing: 0x6b5138,
        flight: 0x4a3c30,
      },
      ...{
        tail: 0x9d8767,
        under: 0xd8d0c0,
        fringe: 0xc7a879,
        speckle: 0x4d3a29,
        edge: 0.7,
        horn: 0xb0703a,
        leg: 0xcf6d2c,
        iris: 0x2e1c10,
        spot: 0xb0703a,
      },
    },
  },
  goose: {
    title: 'goose',
    breed: {
      ...{
        like: 'duck',
        mass: 3.4,
        span: 1.62,
        wing: 0.45,
        chord: 0.24,
        area: 0.29,
        secondaries: 17,
        tail: 0.14,
        tailWide: 0.055,
        trunk: 0.38,
      },
      ...{ head: [0.088, 0.0265, 0.0325], neck: 0.22, neckWide: 0.46, bill: { length: 0.058, depth: 0.035, width: 0.027, flat: 0.35 } },
      ...{ tarsus: 0.08, toe: 0.085, shank: 0.06, stand: 0.16, carry: 1.02, air: 17 },
    },
    coat: {
      ...{
        color: 0x8b8075,
        back: 0x6f655b,
        belly: 0xb8b0a4,
        rump: 0xe6e3dc,
        neck: 0x857a6e,
        head: 0x7c7166,
        wing: 0x756a5f,
        flight: 0x3f3a36,
      },
      ...{ tail: 0xcfc9bf, under: 0x9c958b, fringe: 0xcdc4b6, edge: 0.8, horn: 0xd98a4a, leg: 0xc98476, iris: 0x2c1a10 },
    },
  },
  hawk: {
    title: 'hawk',
    breed: {
      ...{
        like: 'raven',
        mass: 0.85,
        span: 1.22,
        wing: 0.385,
        chord: 0.225,
        area: 0.25,
        secondaries: 13,
        tail: 0.205,
        fork: -0.05,
        tailWide: 0.032,
      },
      ...{ trunk: 0.185, head: [0.054, 0.0262, 0.0285], neck: 0.075, neckWide: 0.82, eye: 0.27, shin: 0.06 },
      ...{ bill: { length: 0.026, depth: 0.0215, width: 0.0155, hook: 0.85, gonys: 0.05 } },
      ...{
        tarsus: 0.074,
        toe: 0.056,
        claw: 0.42,
        shank: 0.09,
        stand: 1,
        carry: 0.42,
        dihedral: 0.14,
        droop: 0,
        air: 11,
        habit: 'soar',
        hackles: 0,
        bristles: false,
      },
    },
    coat: {
      ...{
        color: 0x6b4c33,
        belly: 0xb39a78,
        throat: 0x8d6e4e,
        back: 0x573d2a,
        head: 0x674a32,
        wing: 0x5b412d,
        flight: 0x3a2c22,
        tail: 0x8a6c50,
      },
      ...{
        tailBand: 0x4a3628,
        under: 0xc2ad8f,
        fringe: 0xa58563,
        speckle: 0x4f3826,
        edge: 0.7,
        shine: 0,
        cere: 0xd7ab3a,
        horn: 0x2c2a2a,
        leg: 0xd2a636,
        iris: 0x7a5222,
      },
    },
  },
  // a wood owl: a great round head on hardly any neck, eyes that look ahead, broad wings that turn the air in silence
  owl: {
    title: 'owl',
    breed: {
      ...{ like: 'hawk', mass: 0.48, span: 0.96, wing: 0.27, chord: 0.215, area: 0.18, hand: 'round', secondaries: 12 },
      ...{ tail: 0.165, fork: -0.07, tailWide: 0.034, trunk: 0.165 },
      ...{ head: [0.058, 0.042, 0.042], neck: 0.038, neckWide: 1.18, stout: 1.12, eye: 0.23 },
      ...{ bill: { length: 0.017, depth: 0.014, width: 0.011, hook: 0.9, gonys: 0.04 } },
      ...{ tarsus: 0.05, toe: 0.042, shank: 0.06, stand: 1.15, carry: 0.5, dihedral: 0.08, air: 8, habit: 'row', silent: true },
    },
    coat: {
      ...{ color: 0x8f7655, belly: 0xc9b896, throat: 0xd6c8a8, back: 0x7c6444, head: 0x9a8260, wing: 0x7f6747, flight: 0x5a4a36 },
      ...{ tail: 0x7a6447, tailBand: 0x54452f, bars: 0xb8a37e, under: 0xd8cbae, fringe: 0xbfa87f, speckle: 0x4d3d2a, edge: 0.55, shine: 0 },
      ...{ ring: 0xd9ccb0, cere: 0xb9a67f, horn: 0x8f8250, leg: 0xc4b593, iris: 0x1a120c },
    },
  },
  stork: {
    title: 'stork',
    breed: {
      ...{
        like: 'vulture',
        mass: 3.4,
        span: 1.98,
        wing: 0.575,
        chord: 0.35,
        area: 0.55,
        fingers: 6,
        tail: 0.23,
        fork: 0,
        tailWide: 0.05,
        trunk: 0.31,
      },
      ...{
        bare: false,
        head: [0.088, 0.0275, 0.031],
        neck: 0.3,
        neckWide: 0.42,
        bill: { length: 0.17, depth: 0.03, width: 0.019, hook: 0, gonys: 0.02 },
      },
      ...{ tarsus: 0.215, toe: 0.078, claw: 0.1, shank: 0.14, stand: 0.42, carry: 0.82, dihedral: 0.08, air: 14 },
    },
    coat: { color: 0xe9e6dd, wing: 0xe6e2d8, flight: 0x1d1c1e, under: 0xe0dcd2, edge: 0.15, horn: 0xb53a24, leg: 0xb8452e, iris: 0x2a1a12 },
  },
});

const LENGTHS = ['length', 'span', 'wing', 'chord', 'tail', 'tailWide', 'trunk', 'tarsus', 'toe', 'shank'],
  SHAPES = [
    ...[
      'mass',
      'area',
      'hand',
      'fingers',
      'secondaries',
      'fork',
      'bill',
      'head',
      'stout',
      'neckWide',
      'claw',
      'webbed',
      'stand',
      'carry',
      'roof',
    ],
    ...['dihedral', 'droop', 'air', 'habit', 'gait', 'plumage', 'bare', 'bristles', 'hackles', 'comb', 'cocked', 'eye', 'shin', 'silent'],
  ],
  MARKS = ['tips', 'trailing', 'bars', 'tailBand', 'ring', 'spot', 'cere'],
  BILL = ['length', 'depth', 'width', 'hook', 'gonys', 'horn', 'flat'];

/** What a breed of bird may say of itself: the numbers of `BirdKind` (bird-kinds.js), and `size`, how many times as large it is as the one it is like, and `neck`, metres. */
export const BIRD_WORDS = Object.freeze(['size', 'neck', ...LENGTHS, ...SHAPES]);

function known(what, words, all) {
  for (const word in words) if (!all.includes(word)) throw new Error(`${what} has no "${word}". Did you mean "${nearestWord(word, all)}"?`);
}

// The same bird larger or smaller: its weight goes by the cube of that and its wings by the square, so that a larger one beats them more slowly.
function resized(row, size) {
  const out = { ...row, bill: { ...row.bill }, head: row.head.map(v => v * size) };
  for (const word of LENGTHS) out[word] *= size;
  for (const word of ['length', 'depth', 'width']) out.bill[word] *= size;
  out.mass *= size ** 3;
  out.area *= size ** 2;
  out.air *= Math.sqrt(size);
  return out;
}

const neckOf = ({ length, tail, bill, head, trunk }) => length - tail - bill.length - head[0] - trunk;

// One that is like another. What follows from what it says and is not said goes along: its whole length with its tail and its neck, its wing with its span.
function bred(like, { like: _, size = 1, neck, high: _high, coat: _coat, ...own }) {
  known('A breed of bird', own, BIRD_WORDS);
  if (own.bill) known("A bird's bill", own.bill, BILL);
  const from = size === 1 ? like : resized(like, size),
    row = { ...from, ...own, bill: { ...from.bill, ...own.bill }, plumage: { ...from.plumage, ...own.plumage } };
  if (own.span && !own.wing) row.wing *= own.span / from.span;
  if (!own.area) row.area *= (row.span * row.chord) / (from.span * from.chord);
  if (!own.length) row.length += (neck ?? neckOf(from)) - neckOf(row);
  return row;
}

/**
 * A bird in a coat of its own.
 *
 * @param {import('./bird-kinds.js').BirdKind} row The bird.
 * @param {object} [coat] sRGB hex: `color`, all its plumage, without the marks its kind has; and over that a part of it by the words of bird-plumage.js: `back`,
 *   `belly`, `head`, `wing`, `horn` (its bill), `leg`, `iris`.
 * @returns {import('./bird-kinds.js').BirdKind} A row of its own.
 */
export function birdInCoat(row, coat) {
  if (!coat) return row;
  const { color, ...parts } = coat,
    plumage = { ...row.plumage };
  known("A bird's coat", parts, PLUMAGE_WORDS);
  if (color !== undefined) {
    for (const name of [...FEATHER_COLOURS, ...MARKS]) delete plumage[name];
    plumage.base = color;
  }
  return { ...row, plumage: Object.assign(plumage, parts) };
}

const told = new WeakMap(); // the birds that worlds told, whole, by their rows: a flock's poses are kept by them

function wholeOf(row, breed, options, above) {
  let bird = typeof breed === 'string' ? named(breed, options, above) : breed.like ? bred(named(breed.like, options, above), breed) : breed;
  bird = birdInCoat(bird, row.coat);
  return row.high ? resized(bird, row.high / birdFrame(bird).stands.height) : bird;
}

function named(name, options, above) {
  const row = above.includes(name) ? null : (toldKind('creature', name, options.kinds) ?? BIRD_BREEDS[name]);
  if (!row?.breed) {
    if (Object.hasOwn(BIRD_KINDS, name)) return BIRD_KINDS[name];
    throw new Error(`There is no bird "${name}". Did you mean "${nearestWord(name, Object.keys({ ...BIRD_KINDS, ...BIRD_BREEDS }))}"?`);
  }
  if (!told.has(row)) told.set(row, wholeOf(row, row.breed, options, [...above, name]));
  return told.get(row);
}

/**
 * The measures of a bird, whole.
 *
 * @param {string | object} kind Its name: a row of `BIRD_KINDS`, or a kind told by `defineKind('creature', …)`; or numbers over the one that `like` names, with `high`,
 *   metres it stands, and `coat` if it is told those; or a row that is whole, which is given back.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {import('./bird-kinds.js').BirdKind} The row; the same one for the same name. It is shared: do not change it.
 */
export function birdKind(kind, options = NO_ANIMAL_OPTIONS) {
  if (typeof kind === 'string') return named(kind, options, []);
  return kind.like ? wholeOf(kind, kind, options, []) : kind;
}
