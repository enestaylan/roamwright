/**
 * The builds of cattle, in the old sense of the word: the cloven-footed beasts that are herded, milked, shorn and loaded. Each row stands on one
 * of the kinds of geometry/animals/cattle-kinds.js and says how it differs from it.
 *
 * - `kind`: `cattle`, `sheep`, `goat`, `bison` or `camel`; `size`: against the kind's own height, or `high`, metres to its back, in place of it; `face`: `deer` for a head that is not its kind's;
 * - `leg`: how long in the leg it is, and so much the shallower in the body, against its kind;
 * - `girth`, `muscle`, `bone`, `joint`, `rump`: the barrel's breadth, the flesh on the limbs, the thickness of their bones and of the knees and
 *   hocks, the breadth of the quarters; `bony`: how far the hips, the ribs and the flank's hollow show;
 * - `neck`, `crest`, `dewlap`: its thickness, the weight of its top line, the fold of loose skin under it;
 * - `head`, `ear`, `tail`: their length; `udder`: its size; `hump`: a camel's; `wool`: how deep a fleece hides the limbs; `pads`: a camel's feet;
 * - `horn`: null, or its line in head lengths from the poll, `[[across, out from the face, along it], ...]`, with its `thick`ness at the root,
 *   how strongly it is `ringed`, how far it is pressed `flat`, its colours at the `root` and the `tip`, and the `tines` of an antler, each a `line`
 *   and a `thick`ness of its own;
 * - `hair`: where long hair grows and how long (geometry/animals/cattle-coat.js), in how many `locks`; `coats`: the coats it goes in, rows of
 *   geometry/animals/coat-breeds.js or the name of a kind's there (its own kind's); `coat`: the colour a herd's own tints are laid over (`body`), linear
 *   [r, g, b], and that of its bare `skin`.
 *
 * ```js
 * const names = Object.keys(CATTLE_BUILDS);
 * const { kind, size } = cattleBuild('buffalo', {});
 * ```
 *
 * @level part
 * @need which cattle there are: cows, buffaloes, goats, camels, reindeer and their like
 * @module
 */
import { numbersOf } from './animal-options.js';
import { KINDS } from './cattle-kinds.js';

/** The pale linear colour of horn and light hair. */
const PALE = [0.86, 0.84, 0.8],
  BASE = {
    ...{
      kind: 'cattle',
      size: 1,
      leg: 1,
      girth: 1,
      muscle: 1,
      bone: 1,
      joint: 1,
      rump: 1,
      bony: 0,
      neck: 1,
      crest: 0,
      dewlap: 0,
      head: 1,
      ear: 1,
    },
    ...{ tail: 1, udder: 0, hump: 0, wool: 0, pads: false, horn: null, hair: null, coat: {} },
  };

/**
 * The cattle and other hoofed beasts of burden the kit knows, by name: their size and make, horns, hump, dewlap and coat. A world
 * tells its own with `defineKind('creature', …)`, each `like` one of these.
 */
const CATTLE_BUILDS = {
  cow: {
    ...{ muscle: 0.95, bony: 1, crest: 0.3, dewlap: 1, udder: 1.25 },
    horn: {
      line: [
        [0.155, -0.01, -0.01],
        [0.3, 0.01, -0.02],
        [0.4, 0.08, 0.0],
        [0.43, 0.19, 0.02],
        [0.39, 0.29, 0.0],
      ],
      ...{ thick: 0.043, ringed: 0.35, root: [0.5, 0.45, 0.36], tip: [0.05, 0.045, 0.04] },
    },
    hair: { locks: 260, switch: 1, poll: 0.7 },
  },
  ox: {
    coats: 'ox',
    ...{ size: 1.1, girth: 1.1, muscle: 1.2, bone: 1.14, joint: 1.06, bony: 0.45, neck: 1.14, crest: 0.9, dewlap: 1.35, head: 1.05 },
    horn: {
      line: [
        [0.155, 0.0, -0.02],
        [0.36, 0.01, -0.05],
        [0.55, 0.07, -0.03],
        [0.7, 0.2, 0.02],
        [0.76, 0.38, 0.03],
        [0.74, 0.52, -0.02],
      ],
      ...{ thick: 0.062, ringed: 0.4, root: [0.52, 0.47, 0.38], tip: [0.05, 0.045, 0.04] },
    },
    hair: { locks: 280, switch: 1, poll: 1 },
  },
  sheep: {
    ...{ kind: 'sheep', leg: 0.95, wool: 1, bone: 0.9, joint: 1.32, muscle: 0.95, ear: 1.12 },
    hair: { locks: 2400, fleece: 1 },
    coat: { body: [0.9, 0.86, 0.76], skin: [0.15, 0.118, 0.108] },
  },
  goat: {
    ...{ kind: 'goat', bone: 0.9, muscle: 0.82, bony: 0.35, udder: 0.55 },
    horn: {
      line: [
        [0.068, 0.085, 0.12],
        [0.09, 0.2, -0.01],
        [0.125, 0.265, -0.19],
        [0.175, 0.24, -0.37],
        [0.23, 0.13, -0.54],
      ],
      ...{ thick: 0.056, ringed: 1, flat: 0.62, root: [0.24, 0.2, 0.15], tip: [0.09, 0.075, 0.06] },
    },
    hair: { locks: 2600, coarse: 1, beard: 1 },
  },
  // a caribou: as tall as a small horse, its neck carried low, the beams of its antlers swept back, out and forward again with their tines
  reindeer: {
    ...{
      kind: 'goat',
      face: 'deer',
      size: 1.52,
      leg: 1.04,
      bone: 0.92,
      muscle: 1.08,
      girth: 1.08,
      neck: 1.22,
      crest: 0.5,
      tail: 0.55,
      head: 1.06,
    },
    horn: {
      line: [
        [0.078, 0.048, -0.012],
        [0.221, -0.02, -0.484],
        [0.478, 0.033, -1.066],
        [0.754, 0.326, -1.43],
        [0.902, 0.839, -1.456],
        [0.865, 1.342, -1.287],
      ],
      ...{ thick: 0.047, ringed: 0.12, flat: 0.72, root: [0.2, 0.15, 0.1], tip: [0.42, 0.36, 0.28] },
      tines: [
        {
          thick: 0.03,
          line: [
            [0.078, 0.048, -0.012],
            [0.092, 0.264, 0.079],
            [0.055, 0.494, 0.245],
            [0.028, 0.708, 0.26],
          ],
        },
        {
          thick: 0.032,
          line: [
            [0.157, 0.0, -0.27],
            [0.313, 0.324, -0.13],
            [0.386, 0.619, -0.116],
            [0.386, 0.826, -0.215],
          ],
        },
        {
          thick: 0.02,
          line: [
            [0.681, 0.232, -1.346],
            [0.736, 0.143, -1.668],
            [0.754, 0.16, -1.85],
          ],
        },
        {
          thick: 0.026,
          line: [
            [0.846, 0.601, -1.476],
            [0.938, 0.707, -1.739],
            [0.938, 0.921, -1.829],
          ],
        },
        {
          thick: 0.024,
          line: [
            [0.902, 0.895, -1.439],
            [0.736, 1.104, -1.593],
            [0.662, 1.328, -1.625],
          ],
        },
      ],
    },
    coats: [{ body: [0x8d7a64, 0x7c6a56, 0x9a8a75], points: [0.8, 1], pale: [0.8, 1] }],
    coat: {},
  },
  bison: {
    ...{ kind: 'bison', muscle: 1.05, bone: 1.08, rump: 0.98 },
    horn: {
      line: [
        [0.215, 0.0, 0.09],
        [0.38, 0.0, 0.09],
        [0.48, 0.08, 0.05],
        [0.48, 0.19, 0.01],
        [0.43, 0.27, -0.03],
      ],
      ...{ thick: 0.068, ringed: 0.3, root: [0.075, 0.068, 0.06], tip: [0.03, 0.028, 0.026] },
    },
    hair: { locks: 6400, switch: 0.8, cape: 1, mop: 1, beard: 1.5, chaps: 1 },
    coat: { body: [0.135, 0.085, 0.052] },
  },
  camel: {
    ...{ kind: 'camel', hump: 1, pads: true, bone: 1, joint: 1.18, muscle: 0.86 },
    hair: { locks: 1900, switch: 0.45, topknot: 1, throat: 1, mantle: 1 },
    coat: { body: [0.88, 0.82, 0.72] },
  },
};
CATTLE_BUILDS['pack camel'] = { ...CATTLE_BUILDS.camel, packed: true };

/** What a build may say of itself. */
const CATTLE_WORDS = [...Object.keys(BASE), 'face', 'coats', 'packed', 'deadHead', 'high'];

/**
 * The numbers of a build, whole (`numbersOf`): for a name nobody knows, a cow's.
 * @param {string | object} build Its name, or an object `like` a build that says how this one differs.
 * @param {import('./animal-options.js').AnimalKitOptions} options
 * @returns {object} The numbers, a new object.
 */
function cattleBuild(build, options) {
  const { high, ...numbers } = { ...BASE, ...numbersOf(build, CATTLE_BUILDS, options, 'cow') };
  return high ? { ...numbers, size: high / KINDS[numbers.kind].metres } : numbers;
}

export { CATTLE_BUILDS, CATTLE_WORDS, PALE, cattleBuild };
