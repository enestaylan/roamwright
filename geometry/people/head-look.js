/**
 * Whose head it is, from the words the parts of a head are told (face-part.js, hair-part.js): a skin, an age in years, a build, a cut of hair.
 * What they do not say is drawn by chance from the common spread of faces (person-of.js), so that one word makes a people and the seed
 * each of them.
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { colorOf } from '../builder/primitives.js';
import { browsOf } from './face-hair.js';
import { BEARDS, CUTS, MOUSTACHES } from './hair-cuts.js';
import { AGES } from './hand-part.js';
import { headWarp } from './head-traits.js';
import { lidsAtRest } from './person-eyes.js';
import { cutOf } from './hair-choice.js';
import { rootsOf } from './hair-shade.js';
import { fromAfar } from './hair-single.js';
import { personOf } from './person-of.js';
import { sizeAtAge } from './size-at-age.js';

// How large a head is at an age, beside a grown one (years, times): it is nearly whole when the legs begin to grow
const GROWS = [
    [0, 0.62],
    [1, 0.81],
    [3, 0.87],
    [6, 0.91],
    [12, 0.95],
    [17, 1],
  ],
  CHILD = [11, 17], // the years over which a child's face becomes a grown one's
  UNDER = { combed: 0.08, feathered: [0.6, 0.95] }, // how light the skin is under the thickest of hair combed to one surface, and of dark and of fair hair with a feathered line,
  FAIR = [0.05, 0.3], //   between which lightnesses hair passes from dark to fair (linear)
  NONE = ['bald', 'none', 'shaved'],
  COLOURS = ['colour', 'browColour', 'beardColour', 'moustacheColour', 'lashColour', 'cord'];

/**
 * How large a head is at an age, beside a grown one's.
 *
 * @param {number} years How old.
 * @returns {number} Times a grown one's size.
 */
const headSizeAt = years => sizeAtAge(GROWS, years);

const colours = (from, names) =>
  Object.fromEntries(names.filter(name => from[name] !== undefined).map(name => [name, colorOf(from[name])]));

/**
 * The colours of a head of hair as its makers take them, linear.
 *
 * @param {object} hair A HairLook (person-hair.js) with its colours as 0xrrggbb.
 * @returns {import('./person-hair.js').HairLook} The same with them linear.
 */
const inkedHair = hair => ({ ...hair, ...colours(hair, COLOURS) });

/**
 * A face as its makers take it: its colours linear, and where its hair and brows darken the skin.
 *
 * @param {object} face A PersonLook (person-head.js) with its colours as 0xrrggbb.
 * @param {import('./person-hair.js').HairLook} hair Its hair, as `inkedHair` gives it.
 * @returns {import('./person-head.js').PersonLook} The face.
 */
const inkedFace = (face, hair) => ({
  ...face,
  ...colours(face, ['skin', 'lips', 'iris', 'teeth']),
  hair: hair.colour,
  roots: rootsOf(hair),
  // (between grey locks one sees more grey ones)
  ...(cutOf(hair)?.feathered && {
    hair: fromAfar(hair.colour, hair.grey),
    fineRoots: true,
    underHair: lerp(...UNDER.feathered, sstep(...FAIR, fromAfar(hair.colour, hair.grey)[1])),
  }),
  ...(hair.quiff && { underHair: UNDER.combed }),
  brows: browsOf(hair),
  browColour: hair.browColour ?? hair.colour,
});

/** The words about hair that every part of a head knows, for a face shows its roots: null where they are worked out. */
const HAIR_WORDS = {
  cut: [null],
  beardCut: [null],
  moustacheCut: [null],
  fade: [null],
  hairColour: [null],
  beardColour: [null],
  browColour: [null],
  grey: [null, 0, 1],
  length: [null, 0.1, 4, 'times'],
  beardLength: [null, 0.1, 4, 'times'],
  volume: [null, 0.3, 3, 'times'],
  brow: [null, 0, 2, 'times'],
};

const hex = colour =>
  Array.isArray(colour) ? colour.reduce((n, v) => n * 256 + Math.round(255 * clamp(v, 0, 1) ** (1 / 2.2)), 0) : colour;
const said = words => Object.fromEntries(Object.entries(words).filter(([, value]) => value !== null && value !== undefined));

// The row of a cut or a beard by its name, `null` for none of it.
function rowOf(what, rows, name) {
  if (typeof name !== 'string') return name;
  if (NONE.includes(name)) return null;
  if (!Object.hasOwn(rows, name))
    throw new Error(`There is no ${what} "${name}". There are ${Object.keys(rows).join(', ')}, none, or a row of your own.`);
  return rows[name];
}

/**
 * What was said of the hair, over what a face has already.
 *
 * @param {object} hair Its HairLook.
 * @param {object} words `HAIR_WORDS`, null where nothing was said: `cut`, `beardCut` and `moustacheCut` by name or as a row; `fade`; `hairColour`, which `beardColour` and
 *   `browColour` are too if not said; the others as a HairLook has them.
 * @returns {object} The HairLook with them.
 */
function haired(hair, words) {
  const { cut, beardCut, moustacheCut, hairColour, beardColour, browColour, ...own } = words,
    colour = hairColour ?? hair.colour;
  return {
    ...hair,
    // a colour said for the head alone goes to the brows and the beard too
    ...said({ colour, beardColour: beardColour ?? hairColour, browColour: browColour ?? hairColour, ...own }),
    ...(cut === null ? {} : { cut: rowOf('cut', CUTS, cut) }),
    ...(beardCut === null ? {} : { beard: rowOf('beard', BEARDS, beardCut) }),
    ...((moustacheCut ?? null) === null ? {} : { moustache: rowOf('moustache', MOUSTACHES, moustacheCut) }),
  };
}

/**
 * @typedef {object} HeadLook Whose head it is, for the parts that stand on it: a face's `scalp` and `jaw` carry it as `head`.
 * @property {() => import('./person-head.js').PersonLook} face The face, its chances from their beginning.
 * @property {import('./person-hair.js').HairLook} hair Its hair, linear.
 * @property {number} size Times a grown one's.
 * @property {number} shut How far the lids are drawn down.
 * @property {number} gape How far the jaw is let down, radians.
 * @property {number} seed
 */
/**
 * Works out whose head it is.
 *
 * @param {object} own What a part was told: `skin`, `lips`, `iris`, `age` in years, `fem`, `build`, `gaunt`, `weather`, `traits`, `varied`, `paint`,
 *   `scars`, `ears` and the rest of face-part.js's words, those of `HAIR_WORDS`, and `seed`.
 * @returns {HeadLook} The head.
 */
function headLook(own) {
  const { seed, age, fem, traits } = own,
    child = sstep(CHILD[1], CHILD[0], age),
    look = {
      person: {},
      fem: fem ? 1 : 0,
      age: clamp((age - AGES[0]) / (AGES[1] - AGES[0]), 0, 1),
      skin: hex(own.skin),
      w: own.build,
      gaunt: own.gaunt,
      weather: own.weather,
      features: { ...traits, spread: own.varied },
      ...(own.measures && { measures: own.measures }),
      ...said({ hair: hex(own.hairColour), eye: hex(own.iris) }),
    },
    of = grown => personOf(grown ? look : { ...look, child: 1 }, seed),
    person = of(child < 0.5);
  if (child > 0 && child < 1) {
    const [young, grown] = [person, of(child >= 0.5)][child < 0.5 ? 'reverse' : 'slice']();
    for (const name in grown.traits) person.traits[name] = lerp(grown.traits[name], young.traits[name] ?? 0, child);
  }
  const words = Object.fromEntries(Object.keys(HAIR_WORDS).map(name => [name, own[name] ?? null])),
    hair = inkedHair(haired({ ...person.hair, beard: undefined }, words)),
    face = inkedFace(
      {
        ...person,
        ...said({ lips: own.lips, teeth: own.teeth, paint: own.paint, scars: own.cuts, tired: own.tired }),
        ears: own.ears,
        earSize: own.earSize,
        earPoint: own.earPoint,
        filed: own.filed,
        inked: true,
        balls: false,
      },
      hair,
    );
  return {
    face: () => ({ ...face, chance: mulberry32(seed) }),
    hair,
    seed,
    size: own.size ?? headSizeAt(age),
    shut: Math.max(own.shut, lidsAtRest(face.traits, headWarp(face.traits, mulberry32(seed)))),
    gape: own.gape,
  };
}

export { HAIR_WORDS, haired, headLook, headSizeAt, inkedFace, inkedHair };
