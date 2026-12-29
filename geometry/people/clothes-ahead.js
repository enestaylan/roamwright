/**
 * Everything the clothes of a world's people hang from, and the nets of their heads, sorted into parts a world makes when it is built and a worker fetches when
 * somebody who wears them is first made: the bodies' meshes and all the garments seen far off by the sex they are cut for, and each
 * garment seen near by itself (garment-data.js reads them).
 *
 * ```js
 * const parts = clothesAhead(DEFAULT_CROWD_LOOKS); // when the world is built: what makes each part, by its name
 * const fetchClothes = createClothesFetch(async () => parts); // in a worker, for `crowdJobs({ fetches: [fetchClothes] })`
 * ```
 *
 * @level whole
 * @need the clothes of a world's people hung when it is built, not when they are first seen
 * @module
 */
import { netAhead, netName } from './body-net.js';
import { clothesOf } from './clothes-of.js';
import { keepMade, madeAhead } from './garment-data.js';
import { SKIRT_NET, aheadName, hangAhead } from './garment-fit.js';
import { COARSE, FAR, FINE } from './garment-sew.js';
import { headAhead, headName } from './head-mesh.js';
import { cutsOf, dressedNear } from './outfit.js';

const DRAWS = 48, // so many people in one look have worn every cut it lets chance choose among
  // the meshes a body is dressed from: those every one needs, and those of what is seen near alone
  NETS = {
    far: [
      ['body', FINE],
      ['body', FAR],
      ['gown', FAR],
      ['gown', SKIRT_NET],
      ['bell', COARSE],
    ],
    near: [
      ['gown', FINE],
      ['bell', FINE],
    ],
  },
  HEADS = { far: [2, 4], near: [1, 1.6] }; // and the finenesses of the net of a head (person-far.js, person-head.js)

const sexOf = L => ((L.fem ?? L.garb === 'gown') ? 1 : 0);

/** A garment's own part: a short name made of its long one. */
function partOf(name) {
  let [a, b] = [0x811c9dc5, 0x1b873593];
  for (let i = 0; i < name.length; i++) {
    a = Math.imul(a ^ name.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b ^ name.charCodeAt(i), 0x5bd1e995) >>> 0;
  }
  return `near-${a.toString(36)}${b.toString(36)}`;
}

/**
 * The parts one person's clothes are in.
 * @param {object} L - Their look.
 * @param {number} seed - Whose: as clothesOf's.
 * @param {number[]} lods - The levels of detail asked for.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] - The world's own list of kinds, where a page has more than one world.
 * @returns {string[]}
 */
function partsFor(L, seed, lods, kinds) {
  const fem = sexOf(L),
    parts = [`far-${fem}`];
  if (lods.some(dressedNear))
    parts.push(`near-${fem}`, ...cutsOf(clothesOf(L, seed, kinds), fem, false, kinds).map(({ name }) => partOf(name)));
  return parts;
}

/**
 * All the parts a world's people need.
 * @param {object[]} looks - Theirs.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] - As partsFor's.
 * @returns {Object<string, function(): Object<string, any>>} What makes each part: texts by name, for garment-data.js's keepMade.
 */
function clothesAhead(looks, kinds) {
  const parts = {},
    into = (part, name, make) => ((parts[part] ??= new Map()).set(name, make), part);
  for (const fem of [0, 1])
    for (const [side, nets] of Object.entries(NETS))
      for (const [form, spacing] of nets) into(`${side}-${fem}`, netName(form, fem, spacing), () => netAhead(form, fem, spacing));
  for (const fem of [0, 1])
    for (const [side, finenesses] of Object.entries(HEADS))
      for (const coarse of finenesses) into(`${side}-${fem}`, headName(coarse), () => headAhead(coarse));
  const seen = new Set();
  for (const L of looks)
    for (let seed = 0; seed < (L.wears ? 1 : DRAWS); seed++) {
      const fem = sexOf(L),
        clothes = clothesOf(L, seed, kinds);
      for (const far of [true, false])
        for (const piece of cutsOf(clothes, fem, far, kinds)) {
          const name = aheadName(piece.name, far);
          if (seen.has(name)) continue;
          seen.add(name);
          into(far ? `far-${fem}` : partOf(piece.name), name, () => hangAhead(piece, far));
        }
    }
  return Object.fromEntries(
    Object.entries(parts).map(([part, made]) => [
      part,
      () => Object.fromEntries([...made].map(([name, make]) => [name, madeAhead(name) ?? make()])),
    ]),
  );
}

/**
 * Fetches the parts of the clothes a world hung when it was built ({@link clothesAhead}), each once, for whoever is about to be dressed in them: one of `fetches` of
 * `crowdJobs` (crowd-jobs.js). A part that does not come is hung by the worker itself, and asked for again by the next who wears it.
 *
 * @param {() => Promise<Record<string, () => Promise<object>>>} load Gives what fetches each part, by its name.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] - As partsFor's.
 * @returns {(look: object, seed: number, lods: number[]) => Promise<void> | null} Null for one who is dressed in none: a beast, or a body without a `person`.
 */
function createClothesFetch(load, kinds) {
  const fetched = new Map();
  let parts = null;
  function fetchPart(name) {
    if (!fetched.has(name))
      fetched.set(
        name,
        parts[name]().then(keepMade, () => fetched.delete(name)),
      );
    return fetched.get(name);
  }
  async function fetchAll(look, seed, lods) {
    parts ??= await load();
    await Promise.all(
      partsFor(look, look.dressSeed ?? look.faceSeed ?? seed, lods, kinds)
        .filter(name => parts[name])
        .map(fetchPart),
    );
  }
  return (look, seed, lods) => (look.kind || !look.person ? null : fetchAll(look, seed, lods));
}

export { clothesAhead, createClothesFetch, partsFor };
