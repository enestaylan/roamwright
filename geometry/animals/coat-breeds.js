/**
 * The coats a kind of beast goes in, as rows of numbers, and the one a beast of a herd wears by its own seed: its body's colour, how dark its points are,
 * how pale its belly and muzzle, how much of it is white, and what is drawn over it. A herd's beasts share one skin whose corners say what part of a
 * coat they are (geometry/animals/coat-shares.js); a coat is packed into the instance's own colour, and painted on it (rendering/materials/coat-marks.js) or, for a beast
 * that is drawn alone, on its corners (geometry/animals/coat-paint.js).
 *
 * ```js
 * const colour = new THREE.Color(1, 1, 1), // white: it goes in a coat of its kind
 *   coats = { rows: COATS.cattle, body: null };
 * wearCoat(colour, coats, 7); // the coat of the seventh, packed in the colour of its copy
 * ```
 *
 * @level matter
 * @need cattle, sheep or goats of one herd with a coat each, pied, dun or white-faced
 * @module
 */
import { hashNumber } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';

/** What may be drawn over a coat's own colours. */
const MARKS = ['plain', 'brindled', 'dappled', 'roan', 'spotted', 'fleece', 'tortoise'];

/**
 * @typedef {object} CoatRow
 * @property {number[]} body The colours it comes in (sRGB hex), for a beast that is given none.
 * @property {[number, number]} [white] From how little to how much of it is white: under 0.2 a star or a sock, at a half a pied beast, 1 all white.
 * @property {[number, number]} [points] How near black its legs, its ears' rims, its mane and its switch are.
 * @property {[number, number]} [pale] How pale its belly, its muzzle and the inside of its legs are.
 * @property {string} [mark] One of `MARKS`.
 * @property {number} [often] How often it is seen against the others (1).
 */

/** The coats of each kind, by the names `cattleBuild` and a horse's look give (`coats`). Estimates by eye from photographs of mixed country herds.
 * @type {Record<string, CoatRow[]>} */
const COATS = {
  cattle: [
    { body: [0x744630, 0x84553b, 0x643b29], white: [0, 0.16], points: [0.1, 0.4], pale: [0.2, 0.6], often: 2 }, // red
    { body: [0xa98358, 0x94724c, 0xb99669], points: [0.6, 1], pale: [0.6, 1], often: 2 }, // dun, its legs and neck dark
    { body: [0x2d2723, 0x352b24], white: [0, 0.2], points: [0.8, 1], pale: [0, 0.3] }, // black
    { body: [0x5d4636, 0x6e5a49], points: [0.8, 1], pale: [0.8, 1], often: 1.4 }, // brown, with a mealy ring about the muzzle
    { body: [0x2a2523, 0x7e3f22, 0x5c3a26], white: [0.46, 0.68], points: [0.2, 0.8], often: 2.2 }, // pied
    { body: [0x72442f, 0x805138], white: [0.26, 0.36], points: [0.1, 0.4], pale: [0.3, 0.6] }, // white of face, feet and belly
    { body: [0x80562f, 0x6e4a2c], white: [0, 0.2], points: [0.7, 1], pale: [0.2, 0.5], mark: 'brindled' },
    { body: [0xc9b795, 0xd6c6a8], points: [0.3, 0.9], pale: [0.2, 0.6] }, // cream
    { body: [0x7b4a33, 0x574a45], white: [0.05, 0.3], points: [0.4, 0.8], mark: 'roan', often: 0.6 },
  ],
  ox: [
    { body: [0x9c958a, 0xaaa294, 0x857d73], points: [0.6, 1], pale: [0.3, 0.8], often: 2 }, // the grey of steppe oxen, dark about the neck and the legs
    { body: [0x744630, 0x84553b], white: [0, 0.2], points: [0.1, 0.4], pale: [0.2, 0.6], often: 1.5 },
    { body: [0xa98358, 0x94724c], points: [0.6, 1], pale: [0.6, 1], often: 1.5 },
    { body: [0x80562f, 0x6e4a2c], points: [0.7, 1], pale: [0.2, 0.5], mark: 'brindled' },
    { body: [0x35291f, 0x7e3f22], white: [0.4, 0.6], points: [0.2, 0.8] },
  ],
  sheep: [
    { body: [0xe0d6c0, 0xd2c7ae, 0xc4b89f], points: [0.55, 1], pale: [0.4, 1], mark: 'fleece', often: 3 }, // dark of face and leg
    { body: [0xdfd5bf, 0xcdc2aa], points: [0, 0.2], pale: [0.5, 1], mark: 'fleece', often: 1.5 }, // and white
    { body: [0x5a4a3c, 0x43372e], points: [0.7, 1], pale: [0.2, 0.7], mark: 'fleece', often: 0.5 },
  ],
  goat: [
    { body: [0xc9bfae, 0xd9d2c2], white: [0, 0.2], points: [0, 0.5], pale: [0.2, 0.6] },
    { body: [0x8a6646, 0x9a7a5a, 0x6e5440], white: [0, 0.2], points: [0.9, 1], pale: [0.7, 1], often: 1.5 }, // brown, black of leg and back
    { body: [0x3a332d, 0x6e4a32, 0x8a6646], white: [0.4, 0.66], points: [0.3, 0.9], often: 2 }, // patched
    { body: [0x33302d, 0x3a332d], white: [0, 0.26], points: [0.9, 1], pale: [0, 0.6] },
    { body: [0x7c5a40, 0x4c4038], white: [0.1, 0.34], points: [0.3, 0.8], mark: 'spotted', often: 0.7 },
  ],
  camel: [
    { body: [0xb48a5c, 0xc19c70, 0xa67d52], points: [0.1, 0.4], pale: [0.6, 1], often: 3 },
    { body: [0xcbb18c, 0xd6c3a2], points: [0, 0.2], pale: [0.4, 0.8], often: 1.3 },
    { body: [0x7c5636, 0x6a4a31], points: [0.4, 0.8], pale: [0.4, 0.9] },
  ],
  // village dogs that no one breeds
  dog: [
    { body: [0xa07a4c, 0xb08c5e, 0x8c6a42], white: [0, 0.4], points: [0.2, 0.7], pale: [0.4, 1], often: 3 }, // tawny
    { body: [0x35302b, 0x2c2825], white: [0, 0.45], points: [0.9, 1], pale: [0, 0.5], often: 1.5 }, // black
    { body: [0x6a4c34, 0x7a5638], white: [0, 0.45], points: [0.5, 1], pale: [0.2, 0.8], often: 1.5 }, // brown
    { body: [0x7d5c3a, 0x6b5138], white: [0, 0.3], points: [0.7, 1], pale: [0.1, 0.4], mark: 'brindled' },
    { body: [0x3a332d, 0x8a5c38, 0xa07a4c], white: [0.42, 0.66], points: [0.3, 0.9], often: 1.8 }, // pied
    { body: [0xcbb99a, 0xd8cbb0], points: [0, 0.2], pale: [0.3, 0.8], often: 0.8 }, // cream
    { body: [0x8a8278, 0x77706a], white: [0, 0.3], points: [0.6, 1], pale: [0.4, 0.9], often: 0.6 }, // grey
  ],
  // the cats of a street: their bars are on the skin, as dark as a coat's points are, so that one of black or white shows none
  cat: [
    { body: [0x8c8478, 0x7d746a, 0x948a7a], points: [0.42, 0.62], pale: [0.3, 0.8], often: 2.2 }, // grey, barred with black
    { body: [0x8f7552, 0x7e6748], points: [0.4, 0.6], pale: [0.5, 1], often: 1.4 }, // brown, barred
    { body: [0x8c8478, 0x8f7552], white: [0.4, 0.58], points: [0.42, 0.62], pale: [0.5, 1], often: 1.6 }, // barred, with white
    { body: [0xc98544, 0xd49a5c, 0xbd763a], points: [0, 0.12], pale: [0.5, 1], often: 1.6 }, // ginger, its bars its own colour a little deeper
    { body: [0xcf9050], white: [0.42, 0.62], points: [0, 0.1], pale: [0.6, 1], often: 1 },
    { body: [0x2a2624, 0x332e2b], points: [1, 1], often: 1.4 }, // black
    { body: [0x2a2624], white: [0.44, 0.6], points: [1, 1], often: 1.4 }, // black and white
    { body: [0xb77a42, 0xc18a56], points: [0.6, 1], pale: [0.2, 0.5], mark: 'tortoise', often: 0.8 },
    { body: [0xc18a56], white: [0.42, 0.6], points: [0.6, 1], mark: 'tortoise', often: 0.8 }, // of three colours
    { body: [0xc9c3b8], white: [0.72, 0.95], points: [0, 0.3], often: 0.9 }, // white
    { body: [0x7f8288, 0x6f7278], points: [0.2, 0.4], pale: [0.1, 0.3], often: 0.6 }, // blue-grey
  ],
  bison: [{ body: [0x674e3b], points: [0.5, 1], pale: [0.2, 0.8] }],
  // a horse is always given its colour; the greys among them are dappled whatever row they draw
  horse: [
    { body: [0x6a4a30], white: [0, 0.24], points: [0.9, 1], pale: [0.2, 0.7], often: 3 }, // bay and dun
    { body: [0x7a4a2c], white: [0.05, 0.34], points: [0, 0.12], pale: [0.1, 0.5], often: 2 }, // chestnut
    { body: [0x5c3f2a], white: [0, 0.16], points: [0.8, 1], pale: [0.2, 0.6], mark: 'dappled' },
    { body: [0x6e4a34], white: [0.44, 0.6], points: [0.3, 1], often: 0.45 }, // pied
    { body: [0x6b5347], white: [0.05, 0.2], points: [0.7, 1], mark: 'roan', often: 0.4 },
  ],
};

const TINT_MOST = 3.99, // a body's colour is under this, and what is above it in a channel is the code
  STEP = 4,
  LEVELS = 15,
  SEEDS = 255,
  MUTED = 0.26; // hair is never as strong a colour as the paint it is chosen by; a horse's is muted where it is given (animal-horse-coat.js)

const within = ([low, high] = [0, 0], share) => low + (high - low) * share,
  level = share => Math.round(Math.max(0, Math.min(1, share)) * LEVELS);

/**
 * A beast's coat by its seed.
 * @param {CoatRow[]} rows The coats of its kind.
 * @param {number} seed Any number: the same one, the same coat.
 * @param {number[] | null} [body] Its body's colour, linear [r, g, b], where whoever keeps the herd has chosen it; else one of its row's own.
 * @returns {{ tint: number[], seed: number, white: number, points: number, pale: number, mark: number }}
 */
function coatBySeed(rows, seed, body = null) {
  const draw = k => hashNumber(seed * 1.37 + k * 17.31, 71);
  let left = draw(0) * rows.reduce((sum, row) => sum + (row.often ?? 1), 0),
    row = rows[0];
  for (row of rows) if ((left -= row.often ?? 1) < 0) break;
  const chosen = body ?? C(row.body[Math.floor(draw(1) * row.body.length)]),
    grey = chosen[0] * 0.3 + chosen[1] * 0.59 + chosen[2] * 0.11,
    own = rows === COATS.horse ? chosen : chosen.map(v => v + (grey - v) * MUTED),
    light = 0.82 + 0.34 * draw(2),
    warm = 0.07 * (draw(3) - 0.5),
    even = Math.max(...own) - Math.min(...own) < 0.08 * Math.max(...own) + 0.01 && rows === COATS.horse;
  return {
    tint: own.map((v, i) => Math.min(TINT_MOST, v * light * (1 + warm * (1 - i)))),
    seed: 1 + Math.floor(draw(4) * SEEDS),
    white: within(row.white, draw(5)),
    points: within(row.points, draw(6)),
    pale: within(row.pale, draw(7)),
    mark: even ? MARKS.indexOf('dappled') : Math.max(0, MARKS.indexOf(row.mark)),
  };
}

/**
 * Packs a coat into three numbers, for an instance's colour: in each a body's channel under 4, and above it a code in whole fours. A
 * plain colour has no code, and is drawn as it always was.
 *
 * @param {object} coat `coatBySeed`'s.
 * @param {number[]} coat.tint Its linear colour, and by their names below its marks: `seed` which marks, `white` how much of it is
 *   white, `points` how dark its points are, `pale` its belly, `mark` which kind of mark.
 * @param {number} coat.seed
 * @param {number} coat.white
 * @param {number} coat.points
 * @param {number} coat.pale
 * @param {number} coat.mark
 * @returns {[number, number, number]}
 */
function packCoat({ tint, seed, white, points, pale, mark }) {
  return [tint[0] + STEP * seed, tint[1] + STEP * (level(white) * 16 + level(points)), tint[2] + STEP * (mark * 16 + level(pale))];
}

/**
 * `packCoat` undone.
 *
 * @param {number[]} packed The three numbers.
 * @returns {object} The coat.
 */
function unpackCoat(packed) {
  const code = packed.map(v => Math.floor(v / STEP));
  return {
    tint: packed.map((v, i) => v - STEP * code[i]),
    seed: code[0],
    white: Math.floor(code[1] / 16) / LEVELS,
    points: (code[1] % 16) / LEVELS,
    pale: (code[2] % 16) / LEVELS,
    mark: Math.floor(code[2] / 16),
  };
}

/**
 * Gives an instance's colour the coat of one beast of a herd.
 * @param {{ setRGB: Function, r: number, g: number, b: number }} colour The colour chosen for it, linear, white where none is and it goes in one of its
 *   kind's own; the packed coat is written over it.
 * @param {{ rows: CoatRow[], body: number[] | null }} coats The herd's (`coats` of a herd's look).
 * @param {number} seed
 */
function wearCoat(colour, { rows, body }, seed) {
  const given = [colour.r, colour.g, colour.b];
  if (Math.min(...given) === 1 && rows !== COATS.horse) return colour.setRGB(...packCoat(coatBySeed(rows, seed)));
  return colour.setRGB(...packCoat(coatBySeed(rows, seed, body ? given.map((v, i) => v * body[i]) : given)));
}

/**
 * Gives a still beast's instance (`cattleGeometry` of rendering/animals/farm-livestock.js) a coat of its own over the colour chosen for it. A geometry whose
 * corners carry colours and not shares is left as it is.
 * @param {import('three').InstancedMesh} mesh
 * @param {number} i Which of its instances.
 * @param {import('three').Color} colour Left as it is: a beast drawn in several skins wears it in each, and a coat packed over a packed one shines white.
 * @param {string} [kind] A row of `COATS`.
 * @param {number} [seed]
 */
function wearStill(mesh, i, colour, kind = 'ox', seed = i + 1) {
  mesh.setColorAt(i, mesh.geometry.attributes.aRest ? wearCoat(colour.clone(), { rows: COATS[kind], body: null }, seed) : colour);
}

/**
 * The coats of a herd whose beasts each take one of a palette by number (a troop's mounts, a running herd): so many packed coats of every
 * colour given, the colours in turn, so that neighbours in the list differ in colour, and two of one colour in their marks.
 * @template {{ setRGB: Function, r: number, g: number, b: number }} T
 * @param {{ rows: CoatRow[], body: number[] | null }[]} coats The colours (`horseCoats` of geometry/animals/animal-horse-coat.js).
 * @param {number} each How many coats of each.
 * @param {() => T} white A new white colour to keep a coat in.
 * @returns {T[]}
 */
const coatPalette = (coats, each, white) =>
  Array.from({ length: coats.length * each }, (_, i) => wearCoat(white(), coats[i % coats.length], i + 1));

export { COATS, MARKS, coatBySeed, coatPalette, packCoat, unpackCoat, wearCoat, wearStill };
