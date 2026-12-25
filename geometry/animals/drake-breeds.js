/**
 * Breeds of the drake (drake-build.js): a winged beast told by what makes it another one, as a dog or a horse is. A dragon of a world's own is a row of these
 * numbers; one that needs other parts altogether is a recipe (reptile-kinds.js). A kind may be told so by its name (`breed: { like: 'drake', … }` of `defineKind`); `drakeBuild`
 * gives the same beast as numbers, for a figure that is put together by hand.
 *
 * ```js
 * import { drakeBuild } from 'roamwright/geometry/animals/drake-breeds.js';
 * import { DRAKE_MANNER } from 'roamwright/geometry/animals/drake-build.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createLimbedFigure } from 'roamwright/rendering/animals/limbed-figure.js';
 *
 * const build = drakeBuild({ hip: 1.4, neck: 1.3, span: 0.8, legs: 'hind', hide: { back: 0x33402a } });
 * const drake = createLimbedFigure({ build, manner: DRAKE_MANNER, material: creatureMaterial(true) });
 * scene.add(drake.group);
 * ```
 *
 * @level whole
 * @need a dragon of my own from a few numbers
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { NO_ANIMAL_OPTIONS, lineOf } from './animal-options.js';
import { beastHeadFrame } from './beast-skull.js';
import { DRAKE } from './drake-build.js';
import { reshapeHead, tooth } from './saurian-head.js';

const HORN = [0.075, 0.062, 0.05]; // linear

/**
 * @typedef {object} DrakeBreed What a drake may be told; shares are against `DRAKE`'s own.
 * @property {number} [hip] Metres to its hip at size 1 (4).
 * @property {number} [neck] How long its neck is, a share (1). @property {number} [tail] And its tail.
 * @property {number} [span] How far its wings reach, a share. @property {number} [broad] How far back their sheets reach.
 * @property {'all' | 'hind'} [legs] Whether it has forelegs beside its wings.
 * @property {number} [gaunt] How far it is starved or dried, 0 to 1. @property {number} [slack] How loose its hide hangs. @property {number} [brawn] How far its muscles
 *   stand out (1).
 * @property {number} [scallop] @property {number} [sag] @property {number} [torn] The hems of its wings, as `SaurianWing` has them.
 * @property {number} [ridge] How high the blades down its back are, hip heights.
 * @property {object} [head] What `reshapeHead` takes: `wide`, `deep`, `snout`, `teeth`, `eye`, and `long`, in hip heights.
 * @property {Array<[number[], number[], number[], number, number]>} [horns] Its horns: where each leaves the skull on the right, [across, up, along]; the way it goes; the way
 *   its point is bent; its length; and its half thickness at the root; all in lengths of the head.
 * @property {object} [mane] Strands from its crown and its neck (`LimbedBuild`). @property {object} [hide] Colours and scales over its own (`SaurianHide`).
 */

/** The words of a `DrakeBreed`. */
const WORDS = [
  'hip',
  'neck',
  'tail',
  'span',
  'broad',
  'legs',
  'gaunt',
  'slack',
  'brawn',
  'scallop',
  'sag',
  'torn',
  'ridge',
  'head',
  'horns',
  'mane',
  'hide',
];

// A run of the body made longer or shorter from where it leaves the trunk; what lies past it goes along. `toHead` for the neck, else the tail.
function stretched(build, share, toHead) {
  const [up, along] = build.joints[toHead ? 'neck' : 'tail1'],
    beyond = z => (toHead ? z > along : z < along),
    // a neck keeps its line, a tail its height over the ground
    moved = ([y, z, ...rest]) => (beyond(z) ? [toHead ? up + (y - up) * share : y, along + (z - along) * share, ...rest] : [y, z, ...rest]);
  return {
    ...build,
    joints: Object.fromEntries(Object.entries(build.joints).map(([name, at]) => [name, moved(at)])),
    trunk: build.trunk.map(moved),
    ...(!toHead && build.ridge && { ridge: { ...build.ridge, from: moved([0, build.ridge.from])[1] } }),
    ...(toHead && build.ridge && { ridge: { ...build.ridge, to: moved([0, build.ridge.to])[1] } }),
  };
}

// A wing that reaches farther out from its shoulder, or farther back.
function reaching(wing, span, broad) {
  const [root] = wing.arm.at,
    [lead] = wing.tips,
    out = at => at.map((v, c) => root[c] + (v - root[c]) * span);
  return {
    ...wing,
    arm: { ...wing.arm, at: wing.arm.at.map(out) },
    tips: wing.tips.map(([x, y, z]) => out([x, y, lead[2] + (z - lead[2]) * broad])),
  };
}

// Draws the horns of a head into its skin.
const hornedDress =
  horns =>
  (builder, { build, bones }) => {
    const size = build.head.long * build.hip,
      place = beastHeadFrame({ poll: build.joints.poll }, build.head);
    for (const [at, way, bend, long, thick] of horns)
      for (const side of [-1, 1]) {
        const mirrored = ([x, y, z]) => [side * x, y, z];
        tooth(builder, {
          root: mirrored(place(...at)).map(v => v * build.hip),
          way: mirrored(way),
          bend: mirrored(bend),
          long: long * size,
          thick: thick * size,
          colour: HORN,
          bone: bones.indexOf('head'),
          sides: 10,
          steps: 4,
          wet: 0.35,
          flat: 0.86,
        });
      }
  };

/**
 * The whole build of a breed of drake.
 *
 * @param {DrakeBreed} [numbers] What it is told; what is left out is `DRAKE`'s.
 * @returns {import('./limbed-landmarks.js').LimbedBuild & { dress?: Function }} The beast as numbers, and in `dress` its horns, for `limbedWork`.
 */
function drakeBuild({
  hip = DRAKE.hip,
  neck = 1,
  tail = 1,
  span = 1,
  broad = 1,
  legs = 'all',
  ridge,
  head,
  horns,
  hide,
  mane,
  ...rest
} = {}) {
  const { gaunt, slack, brawn, ...hem } = rest,
    [one] = DRAKE.wings;
  let build = { ...DRAKE, hip };
  if (neck !== 1) build = stretched(build, neck, true);
  if (tail !== 1) build = stretched(build, tail, false);
  return {
    ...build,
    ...(legs === 'hind' && { limbs: build.limbs.filter(({ name }) => name === 'hind') }),
    ...(gaunt !== undefined && { gaunt }),
    ...(slack !== undefined && { slack }),
    ...(brawn !== undefined && { brawn }),
    wings: [{ ...(span === 1 && broad === 1 ? one : reaching(one, span, broad)), ...hem }],
    ridge: { ...build.ridge, ...(ridge !== undefined && { high: ridge }) },
    head: head ? reshapeHead(DRAKE.head, head) : DRAKE.head,
    hide: { ...DRAKE.hide, ...hide },
    ...(mane && { mane }),
    ...(horns && { dress: hornedDress(horns) }),
  };
}

/**
 * The numbers of a breed through all it is `like`, the nearest saying last; its `hide` and its `head` are laid over one another word by word.
 *
 * @param {string | DrakeBreed} breed A kind's name, or numbers with the kind they are `like`.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {DrakeBreed} The numbers. Throws at a word a drake is not told in.
 */
function drakeNumbers(breed, options = NO_ANIMAL_OPTIONS) {
  const numbers = {},
    { root, rows } = lineOf(breed, options);
  if (root !== 'drake')
    throw new Error(`Only the drake is told in a drake's numbers. One like "${root}" is told part by part: like: '${root}', told: { … }`);
  for (const { breed: own } of rows.reverse()) {
    if (typeof own !== 'object') continue;
    for (const word in own)
      if (word !== 'like' && !WORDS.includes(word))
        throw new Error(`A drake has no "${word}". Did you mean "${nearestWord(word, WORDS)}"?`);
    const { like: _, hide, head, ...others } = own;
    Object.assign(numbers, others, hide && { hide: { ...numbers.hide, ...hide } }, head && { head: { ...numbers.head, ...head } });
  }
  return numbers;
}

export { drakeBuild, drakeNumbers };
