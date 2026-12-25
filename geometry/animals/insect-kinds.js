/**
 * Small many-legged things as kinds of creature: flies, wasps, bees, moths, butterflies and dragonflies, and on foot ants, beetles, spiders and crabs, by name with their
 * length; and new ones told by how they differ from one that is there. For one alone `createCreature` (rendering/animals/creature-figure.js); for many `insectCrowd`, whose answer
 * is spread into what a swarm or a crowd of walkers takes.
 *
 * ```js
 * import { insectCrowd } from 'roamwright/geometry/animals/insect-kinds.js';
 * import { movingHide } from 'roamwright/rendering/animals/creature-material.js';
 * import { createInsectSwarm } from 'roamwright/rendering/animals/insect-swarm.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('creature', 'fen hornet', {
 *   title: 'Fen hornet',
 *   breed: { like: 'wasp', long: 0.04, stout: 1.2, wing: 1.3 },
 *   coat: { color: 0x2a3a2a, mark: 0x9ac23a },
 * });
 * const swarm = createInsectSwarm({ ...insectCrowd('fen hornet'), count: 30, manner: 'hover', anchors: [0, 1, 0], eye: camera.position, material: movingHide });
 * ```
 *
 * @level part
 * @need an insect, a spider or a swarm of my own
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { NO_ANIMAL_OPTIONS, lineOf } from './animal-options.js';
import { CRAB_COLOURS, CRAB_GAIT, crabBody } from './crab-body.js';
import { FLIERS } from './flier-rows.js';
import { ANT_COLOURS, ANT_GAIT, BEETLE_COLOURS, BEETLE_GAIT, antBody, beetleBody } from './insect-body.js';
import { speckBody } from './speck-body.js';
import { SPIDER_COLOURS, SPIDER_GAIT, spiderBody } from './spider-body.js';
import { FLIER_BODIES } from './winged-insects.js';

// The bodies the kit has. `long` is metres from the head to the end of the body; `main` which of its colours is its own colour.
const winged = (name, long, main, more = {}) => ({
    ...{ make: FLIER_BODIES[name], beat: FLIERS[name].beat, colours: FLIERS[name].colours },
    ...{ long, main, glide: 0, bob: 0, ...more },
  }),
  BODIES = {
    fly: winged('fly', 0.009, 'chest'),
    wasp: winged('wasp', 0.018, 'chest'),
    moth: winged('moth', 0.021, 'fur'),
    butterfly: winged('butterfly', 0.028, 'wing', { glide: 0.2, bob: 0.3 }),
    dragonfly: winged('dragonfly', 0.065, 'chest', { glide: 0.25 }),
    ant: { make: antBody, gait: ANT_GAIT, colours: ANT_COLOURS, long: 0.009, main: 'shell' },
    beetle: { make: beetleBody, gait: BEETLE_GAIT, colours: BEETLE_COLOURS, long: 0.024, main: 'shell' },
    spider: { make: spiderBody, gait: SPIDER_GAIT, colours: SPIDER_COLOURS, long: 0.02, main: 'ground' },
    crab: { make: crabBody, gait: CRAB_GAIT, colours: CRAB_COLOURS, long: 0.06, main: 'shell' },
  };

/** The engine's own, by name: rows of `CREATURES` (creature-kinds.js). */
export const INSECT_BREEDS = Object.freeze({
  ...Object.fromEntries(Object.keys(BODIES).map(name => [name, { title: name, breed: name }])),
  bee: {
    title: 'bee',
    breed: { like: 'wasp', long: 0.014, stout: 1.45, wing: 0.85, rate: 1.6 },
    coat: { color: 0x5a4022, belly: 0x2c1e12, mark: 0xa87430, leg: 0x2a1c10, wing: 0xb4ab98 },
  },
  horsefly: {
    title: 'horsefly',
    breed: { like: 'fly', long: 0.021, stout: 1.1, wing: 1.1, rate: 0.7 },
    coat: { color: 0x4c453a, belly: 0x5e4a34, mark: 0x241d16, eye: 0x2f4a34, wing: 0x9a917e },
  },
});

/**
 * What a breed of them may say of itself: `long`, metres; `size`, how many times as long it is as the one it is like; `stout`, how broad, and `wing`, how large its wings
 * are, and `rate`, how fast they beat, in shares of that one's; `glide`, the share of the time it holds its wings still, and `bob`, how far a beat throws its body, in
 * its lengths.
 */
export const INSECT_WORDS = Object.freeze(['long', 'size', 'stout', 'wing', 'rate', 'glide', 'bob']);
const WINGED = ['wing', 'rate', 'glide', 'bob'];

function known(what, words, all) {
  for (const word in words) if (!all.includes(word)) throw new Error(`${what} has no "${word}". Did you mean "${nearestWord(word, all)}"?`);
}

/**
 * The colours a coat gives one of these.
 *
 * @param {object} insect What `insectKind` gives.
 * @param {object} [coat] The colours of its body by their names there, each `0xrrggbb`; `color` is that of the body itself.
 * @returns {object} The insect, in it.
 */
export function insectInCoat(insect, coat) {
  if (!coat) return insect;
  const { color, ...parts } = coat,
    { colours, main } = BODIES[insect.body];
  known(`The coat of a ${insect.body}`, parts, ['color', ...Object.keys(colours)]);
  return { ...insect, colours: { ...insect.colours, ...(color !== undefined && { [main]: color }), ...parts } };
}

/**
 * One of these, whole.
 *
 * @param {string | object} kind Its name (`INSECT_BREEDS`, or a world's own by `defineKind('creature', …)`), or what it is `like` and how it differs (`INSECT_WORDS`), with
 *   a `coat`.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {{ body: string, long: number, colours: object, stout: number, wing: number, beat?: object, gait?: object, glide: number, bob: number }} The body it is made as;
 *   its length in metres; its colours over that body's; its shape; and how it beats its wings (`wingsMotion`) or how it walks (`legsMotion`).
 */
export function insectKind(kind, options = NO_ANIMAL_OPTIONS) {
  const { root, rows } = lineOf(kind, options),
    own = INSECT_BREEDS[root];
  if (!own) throw new Error(`There is no insect "${root}". Did you mean "${nearestWord(String(root), Object.keys(INSECT_BREEDS))}"?`);
  const base = lineOf(own.breed, NO_ANIMAL_OPTIONS),
    body = base.root,
    { long, gait, beat, glide = 0, bob = 0 } = BODIES[body],
    words = beat ? INSECT_WORDS : INSECT_WORDS.filter(word => !WINGED.includes(word)),
    said = new Set();
  let out = { body, long, colours: {}, stout: 1, wing: 1, rate: 1, glide, bob };
  // from the body it comes from to itself, each over the last; `lineOf` has what a kind says twice, once with its coat
  for (const { breed, coat } of [...rows, own, ...base.rows].reverse()) {
    if (typeof breed === 'object' && !said.has(breed)) {
      said.add(breed);
      const { like: _, coat: within, ...told } = breed;
      known(`A breed of ${body}`, told, words);
      const { long: length, size = 1, stout = 1, wing = 1, rate = 1, ...flight } = told;
      out = { ...out, ...flight, long: length ?? out.long * size, stout: out.stout * stout, wing: out.wing * wing, rate: out.rate * rate };
      out = insectInCoat(out, within);
    }
    out = insectInCoat(out, coat);
  }
  const { rate, ...insect } = out;
  if (gait) return { ...insect, gait };
  return { ...insect, beat: { ...beat, rate: beat.rate * rate, hinges: beat.hinges.map(hinge => broader(hinge, beat.hip, insect.stout)) } };
}

// A point of the body on a stouter one: broader from the middle out, and deeper from where the legs join up.
const broader = ([x, y, z], hip, stout) => [x * stout, y > hip ? hip + (y - hip) * stout : y, z];

// A body with its own breadth and its own size of wing.
function shaped(arrays, { stout, wing, beat }) {
  if (stout === 1 && wing === 1) return arrays;
  const { position, normal, aLimb } = arrays,
    out = new Float32Array(position),
    ways = new normal.constructor(normal),
    flies = !!beat,
    full = Number.isInteger(normal[0]) && normal.constructor !== Float32Array ? 127 : 1;
  for (let i = 0; i < aLimb.length; i++) {
    const limb = aLimb[i],
      at = [out[i * 3], out[i * 3 + 1], out[i * 3 + 2]];
    if (flies && limb < 0) {
      // about the hinge it was made at, then to where the stouter body has that
      const side = Math.sign(at[0]) || 1,
        [x, y, z] = beat.hinges[(-limb - 1) % 2] ?? beat.hinges[0],
        was = [x / stout, y > beat.hip ? beat.hip + (y - beat.hip) / stout : y, z];
      out[i * 3] = side * (x + (at[0] * side - was[0]) * wing);
      out[i * 3 + 1] = y + (at[1] - was[1]) * wing;
      out[i * 3 + 2] = z + (at[2] - was[2]) * wing;
    } else if (limb === 0) {
      out.set(flies ? broader(at, beat.hip, stout) : [at[0] * stout, at[1], at[2]], i * 3);
      const way = [ways[i * 3] / stout, ways[i * 3 + 1], ways[i * 3 + 2]],
        long = Math.hypot(...way) || 1;
      for (let axis = 0; axis < 3; axis++) ways[i * 3 + axis] = full === 1 ? way[axis] / long : Math.round((way[axis] / long) * full);
    }
  }
  return { ...arrays, position: out, normal: ways };
}

/**
 * Its skins, made in steps (runtime/frames/in-steps.js): with every leg, a light one, and a speck.
 *
 * @param {object} insect What `insectKind` gives.
 * @returns {Generator<undefined, { near: object, far: object, speck: object }>} Their arrays, one body long, for `createMovingCrowd`.
 */
export function* insectSkins(insect) {
  const { make } = BODIES[insect.body],
    { colours } = insect,
    near = shaped(make({ colours, far: false }), insect);
  yield;
  const far = shaped(make({ colours, far: true }), insect);
  return { near, far, speck: speckBody(far, insect.gait?.legs ?? null) };
}

/**
 * All that a crowd is told of its kind, by a name: spread it into the options of `createInsectSwarm` (rendering/animals/insect-swarm.js) for what flies, of `createWalkerCrowd`,
 * `createCrawlerStream`, `createCrawlerMill` and their like (rendering/animals/crawler-pack.js) for what goes on foot.
 *
 * @param {string | object} kind As `insectKind` takes it.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {{ bodies: object, size: number, within: number, beat?: object, gait?: object, glide?: number, bob?: number }} Its skins; its length and how near one has its full
 *   skin, metres; and how it moves.
 */
export function insectCrowd(kind, options) {
  const insect = insectKind(kind, options),
    { long: size, beat, gait, glide, bob } = insect,
    bodies = atOnce(insectSkins(insect));
  return gait ? { bodies, size, gait, within: 60 * size } : { bodies, size, beat, glide, bob, within: 90 * size };
}
