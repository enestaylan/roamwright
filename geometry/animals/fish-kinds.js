/**
 * Fishes as kinds of creature: the forms of fish-breeds.js by name with their length, and new ones told by how they differ from one that is there.
 *
 * ```js
 * import { fishKind } from 'roamwright/geometry/animals/fish-kinds.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createFishFigure } from 'roamwright/rendering/animals/fish-figure.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('creature', 'silt whiskerer', {
 *   title: 'Silt whiskerer',
 *   breed: { like: 'catfish', long: 2.2, deep: 1.2, barbels: 1.6, tail: 0.8 },
 *   coat: { color: 0x6a5a3a, back: 0x2c2820, belly: 0xb8a888 },
 * });
 * const { rig, group } = createFishFigure(fishKind('silt whiskerer'), creatureMaterial(true)); // or createCreature('silt whiskerer')
 * ```
 *
 * @level part
 * @need a fish of my own
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { NO_ANIMAL_OPTIONS, lineOf } from './animal-options.js';
import { CATFISH, SHARK, SHOALER } from './fish-breeds.js';

// The bodies the kit has: each a form, and metres from the snout to the tail's tips.
const FORMS = { catfish: { form: CATFISH, long: 1.3 }, shark: { form: SHARK, long: 2.4 }, herring: { form: SHOALER, long: 0.26 } };

/** The engine's own fishes, by name: rows of `CREATURES` (creature-kinds.js). */
export const FISH_BREEDS = Object.freeze({
  catfish: { title: 'catfish', breed: 'catfish' },
  shark: { title: 'shark', breed: 'shark' },
  herring: { title: 'herring', breed: 'herring' },
  trout: {
    title: 'trout',
    breed: { like: 'herring', long: 0.42, deep: 0.88, wide: 1.2, tail: 0.86 },
    coat: { color: 0x9a8a5c, back: 0x4a4a2e, belly: 0xd6cdb0, fin: 0x7c6a40, iris: 0x8a7434 },
  },
  carp: {
    title: 'carp',
    breed: { like: 'herring', long: 0.55, deep: 1.18, wide: 1.5, tail: 0.9, fins: 1.15 },
    coat: { color: 0x8f7440, back: 0x4c4026, belly: 0xc9b27c, fin: 0x6a4a2c, iris: 0x7a5a24 },
  },
  eelCatfish: {
    title: 'eel catfish',
    breed: { like: 'catfish', long: 0.7, deep: 0.62, wide: 0.6, tail: 0.7, barbels: 0.8 },
    coat: { color: 0x4a4436, back: 0x24221e, belly: 0x948a74, fin: 0x322e26 },
  },
});

/**
 * What a breed of fish may say of itself: `long`, metres; `size`, how many times as long it is as the one it is like; and in shares of that one's, `deep` from back to
 * belly, `wide`, the `tail` fin, the other `fins`, the `barbels` (0: none).
 */
export const FISH_WORDS = Object.freeze(['long', 'size', 'deep', 'wide', 'tail', 'fins', 'barbels']);
const SHAPE = ['deep', 'wide', 'tail', 'fins', 'barbels'],
  // A coat's words, and what the form calls them.
  COAT = { color: 'flank', back: 'back', belly: 'belly', fin: 'fin', mouth: 'mouth', iris: 'iris' },
  TAIL = -0.55; // the fins whose root lies behind this, on the average, are the tail's

function known(what, words, all) {
  for (const word in words) if (!all.includes(word)) throw new Error(`${what} has no "${word}". Did you mean "${nearestWord(word, all)}"?`);
}

/**
 * The colours a coat gives a fish.
 *
 * @param {object} [coat] `color` (its flanks), `back`, `belly`, `fin`, `mouth`, `iris`, each `0xrrggbb`.
 * @returns {object} The words of a form's `colours`.
 */
export function fishColours(coat = {}) {
  known("A fish's coat", coat, Object.keys(COAT));
  return Object.fromEntries(Object.entries(coat).map(([word, colour]) => [COAT[word], colour]));
}

// The point of a line of points nearest to another point.
function nearestOn(line, point) {
  let best = line[0],
    least = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      way = b.map((v, axis) => v - a[axis]),
      far = way.reduce((sum, v) => sum + v * v, 0),
      share = Math.min(1, Math.max(0, way.reduce((sum, v, axis) => sum + v * (point[axis] - a[axis]), 0) / far)),
      on = a.map((v, axis) => v + way[axis] * share),
      off = Math.hypot(...on.map((v, axis) => v - point[axis]));
    if (off < least) [best, least] = [on, off];
  }
  return best;
}

// The same form deeper, wider, with larger or smaller fins. Its own name goes with it, for a body once sculpted is kept by that.
function shaped(form, { deep = 1, wide = 1, tail = 1, fins = 1, barbels = 1 }) {
  const section = ([z, middle, up, down, half, ...square]) => [z, middle * deep, up * deep, down * deep, half * wide, ...square],
    place = ([x, y, z]) => [x * wide, y * deep, z],
    out = { ...form, id: `${form.id} ${[deep, wide, tail, fins, barbels]}`, sections: form.sections.map(section) };
  if (form.jaw) out.jaw = { ...form.jaw, hinge: [form.jaw.hinge[0] * deep, form.jaw.hinge[1]], sections: form.jaw.sections.map(section) };
  if (Array.isArray(form.mouth)) out.mouth = form.mouth.map(section);
  if (form.nostrils) out.nostrils = form.nostrils.map(place);
  out.eye = { ...form.eye, y: form.eye.y * deep };
  out.gills = form.gills?.map(gill => ({ ...gill, low: gill.low * deep, high: gill.high * deep }));
  out.barbels = barbels
    ? form.barbels?.map(barbel => {
        const from = place(barbel.from);
        return { ...barbel, from, to: barbel.to.map(point => place(point).map((v, axis) => from[axis] + (v - from[axis]) * barbels)) };
      })
    : undefined;
  out.fins = form.fins.map(fin => {
    const root = fin.root.map(place),
      isTail = !fin.paired && root.reduce((sum, [, , z]) => sum + z, 0) / root.length < TAIL,
      by = isTail ? tail : fins;
    return {
      ...fin,
      root,
      edge: fin.edge.map(place).map(point => {
        const from = nearestOn(root, point);
        return point.map((v, axis) => from[axis] + (v - from[axis]) * by);
      }),
    };
  });
  return out;
}

/**
 * A fish, whole.
 *
 * @param {string | object} kind Its name (`FISH_BREEDS`, or a world's own by `defineKind('creature', …)`), or what it is `like` and how it differs (`FISH_WORDS`), with a `coat`.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {{ form: object, long: number, colours: object, small: boolean }} Its form, as fish-body.js draws it; metres from the snout to the tail's tips; its colours over
 *   the form's; and whether it is one of a shoal, which has no jaw to open and is bent as it is drawn.
 */
export function fishKind(kind, options = NO_ANIMAL_OPTIONS) {
  const { root, rows } = lineOf(kind, options),
    own = FISH_BREEDS[root];
  if (!own) throw new Error(`There is no fish "${root}". Did you mean "${nearestWord(String(root), Object.keys(FISH_BREEDS))}"?`);
  const base = lineOf(own.breed, NO_ANIMAL_OPTIONS),
    { form, long: usual } = FORMS[base.root],
    shape = {},
    colours = {},
    said = new Set();
  let long = usual;
  // from the form it comes from to itself, each over the last; `lineOf` has what a kind says twice, once with its coat
  for (const { breed, coat } of [...rows, own, ...base.rows].reverse()) {
    if (typeof breed === 'object' && !said.has(breed)) {
      said.add(breed);
      const { like: _, coat: within, ...words } = breed;
      known('A breed of fish', words, FISH_WORDS);
      long = words.long ?? long * (words.size ?? 1);
      for (const word of SHAPE) if (word in words) shape[word] = (shape[word] ?? 1) * words[word];
      Object.assign(colours, fishColours(within));
    }
    Object.assign(colours, fishColours(coat));
  }
  return { form: Object.keys(shape).length ? shaped(form, shape) : form, long, colours, small: !form.jaw };
}
