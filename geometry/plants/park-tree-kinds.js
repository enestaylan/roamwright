/**
 * The trees of a park, a campus or a garden by name: plane, linden, maple, crimson maple, ash, birch, white poplar, willow, purple plum, blue spruce, black pine, a blue cedar and a green one, maple and ash as they grow in a close row (`rowMaple`, `rowAsh`), and two bushes, spreading juniper and privet, each with its own
 * habit, bark and green. They are told as the trees of a street are, so that the same work grows them on a page or on its workers (`growStreetTrees`, `orderStreetTrees`).
 *
 * ```js
 * import { PARK_TREES, treeForms } from 'roamwright/geometry/plants/park-tree-kinds.js';
 * import { growStreetTrees } from 'roamwright/geometry/plants/street-tree-kinds.js';
 *
 * const { forms, pick } = treeForms();
 * const form = forms[Math.floor(pick('linden', 0.6) * forms.length)]; // name and index within the kind
 * const { linden } = growStreetTrees(['linden'], { kinds: PARK_TREES, seed: 7 });
 * const { near, far } = linden[form.index]; // for `geometryOfParts`
 * ```
 *
 * The colours are a leaf's own in even light: the sun through it is the material's (`createTreeMaterial`).
 *
 * @level whole
 * @need the kinds of tree in a park, a campus or a garden, each told from the others
 * @module
 */
import { BARKS } from './bark-atlas.js';
import { STREET_PLANE } from './street-tree-kinds.js';
import { TREE_KINDS } from './tree-kinds.js';
import { BIRCH, CEDAR, PINE, SPRUCE } from './tree-species.js';

const likeA = (species, { bole, crown, whorls, shoots, wood, leaf, far }) => ({
  ...species,
  bole: { ...species.bole, ...bole },
  ...(species.crown && { crown: { ...species.crown, ...crown } }),
  ...(species.whorls && { whorls: { ...species.whorls, ...whorls } }),
  shoots: { ...species.shoots, ...shoots },
  wood: { ...species.wood, ...wood },
  leaf: { ...species.leaf, ...leaf },
  far: { ...species.far, ...far },
});

// Another build of the same kind: what of its bole and its crown is unlike.
const form = (species, bole, crown) => ({ bole: { ...species.bole, ...bole }, crown: { ...species.crown, ...crown } });

const PLANE = likeA(STREET_PLANE, {
    bole: { height: 5, clear: 2.4 },
    crown: { foot: 3.1, top: 10.4, reach: 3.4, lobes: 21, profile: [0.86, 1.08, 1, 0.74, 0.2], light: 2500 },
    shoots: { most: 3400 },
    wood: { colour: 0x8c8574, girth: 0.2 },
    leaf: { card: 0.6, each: 4, shade: 0.5, greens: [0x66803b, 0x748c42, 0x587236, 0x7f964a, 0x6b8540] },
  }),
  LINDEN = likeA(STREET_PLANE, {
    bole: { height: 6, clear: 2.1, lean: 0.12 },
    crown: { foot: 2.5, top: 9.2, reach: 2.5, lobes: 20, size: [0.85, 1.3], profile: [0.9, 1.1, 0.95, 0.66, 0.16], light: 2300 },
    wood: { bark: BARKS.furrowed, colour: 0x6a6157, girth: 0.16 },
    leaf: { tile: 'round', card: 0.56, shade: 0.5, greens: [0x5c7a3a, 0x68863f, 0x506d34, 0x739045, 0x5f7f3c] },
    far: { tile: 'roundBough' },
  }),
  MAPLE = likeA(STREET_PLANE, {
    bole: { height: 5.4, clear: 1.9, lean: 0.24 },
    crown: { foot: 2.2, top: 9, reach: 2.7, lobes: 19, size: [0.85, 1.4], profile: [0.75, 1.05, 1.02, 0.8, 0.28], light: 2100 },
    shoots: { rise: 0.18 },
    wood: { bark: BARKS.furrowed, colour: 0x6f665b, girth: 0.14 },
    leaf: { card: 0.48, each: 4, shade: 0.52, greens: [0x6f8c3c, 0x7e9a44, 0x5f7c36, 0x8aa44d, 0x74913f] },
    far: { card: 1.15 },
  }),
  CRIMSON = likeA(MAPLE, { leaf: { greens: [0x63403a, 0x744a3f, 0x523330, 0x7f5546, 0x5c3b36] } }),
  ASH = likeA(STREET_PLANE, {
    bole: { height: 6.4, clear: 2.6, lean: 0.35, wander: 0.1 },
    crown: { foot: 3, top: 10, reach: 2.5, lobes: 15, size: [0.85, 1.4], profile: [0.7, 1, 1.05, 0.8, 0.3], light: 1700 },
    shoots: { rise: 0.18, most: 2600 },
    wood: { bark: BARKS.furrowed, colour: 0x7a7264, girth: 0.15 },
    leaf: { tile: 'feather', card: 0.62, shade: 0.55, hang: 0.18, greens: [0x6b8140, 0x788d49, 0x5c7239, 0x849653, 0x708645] },
    far: { tile: 'featherBough', card: 1.3 },
  }),
  // the same two as they grow in a close row or on a street of trees, drawn up by their neighbours' shade: a clean slender stem, and a crown that begins over a walker's head and arches out
  ROW_MAPLE = likeA(MAPLE, {
    bole: { height: 7.6, clear: 3.6, lean: 0.3, wander: 0.1 },
    crown: { foot: 4, top: 12.6, reach: 3.8, lobes: 25, size: [0.95, 1.55], profile: [0.8, 1.08, 1, 0.74, 0.24], light: 2500 },
    shoots: { most: 3200 },
    wood: { girth: 0.145, colour: 0x5d564e },
    leaf: { card: 0.52 },
  }),
  ROW_ASH = likeA(ASH, {
    bole: { height: 8.4, clear: 3.7, lean: 0.4 },
    crown: { foot: 4.2, top: 13.2, reach: 3.5, lobes: 22, size: [0.95, 1.5], light: 2200 },
    shoots: { most: 3200 },
    wood: { girth: 0.155, colour: 0x625b50 },
  }),
  POPLAR = likeA(STREET_PLANE, {
    bole: { height: 13.5, clear: 1.8, lean: 0.3, wander: 0.07 },
    crown: { foot: 2, top: 17, reach: 1.9, lobes: 27, size: [0.75, 1.2], flat: 1.35, profile: [0.75, 1, 1.05, 0.82, 0.24], light: 2600 },
    shoots: { rise: 0.4, wander: 0.18, most: 3600 },
    wood: { bark: BARKS.papery, colour: 0xb9b5a8, dark: 0x57504a, girth: 0.24 },
    leaf: { tile: 'round', card: 0.5, shade: 0.6, hang: 0.12, greens: [0x778b5c, 0x889a6c, 0x697e50, 0x98a87d, 0x7f9263] },
    far: { tile: 'roundBough', card: 1.05 },
  }),
  PLUM = likeA(STREET_PLANE, {
    bole: { height: 2.4, clear: 1.1, lean: 0.25, wander: 0.1 },
    crown: { foot: 1.3, top: 5.6, reach: 2.2, lobes: 16, size: [0.7, 1.15], profile: [0.7, 1.02, 1.05, 0.8, 0.3], light: 2000 },
    shoots: { step: 0.18, rise: 0.22, most: 2600 },
    wood: { bark: BARKS.furrowed, colour: 0x4d423d, girth: 0.11 },
    leaf: { tile: 'round', card: 0.4, shade: 0.55, greens: [0x5b2b33, 0x6c343a, 0x47222b, 0x7a4042, 0x532730] },
    far: { tile: 'roundBough', card: 0.95, cell: 0.6 },
  }),
  BLUE_SPRUCE = likeA(SPRUCE, {
    bole: { height: 9.4, clear: 0.25, lean: 0.05 },
    whorls: { foot: 0.3, apart: 0.42, reach: 2.9, profile: [1, 0.98, 0.84, 0.66, 0.46, 0.26, 0.05], droop: 0.32, hang: 0.25, gaps: 0.04 },
    wood: { colour: 0x6d6158, moss: 0.1 },
    leaf: { shade: 0.5, greens: [0x63807a, 0x738f8a, 0x557068, 0x809b98, 0x6a867f] },
  }),
  BLACK_PINE = likeA(PINE, {
    bole: { height: 9, clear: 1.7, lean: 0.35, wander: 0.12 },
    crown: {
      foot: 2,
      top: 10.2,
      reach: 2.6,
      lobes: 19,
      size: [0.85, 1.3],
      flat: 0.62,
      profile: [0.92, 1.06, 0.88, 0.6, 0.16],
      light: 2300,
    },
    shoots: { rise: 0.12, wander: 0.3, most: 3000 },
    wood: { colour: 0x6a5f55, girth: 0.17, stubs: 5 },
    leaf: { card: 0.58, shade: 0.5, greens: [0x5d6d38, 0x69793f, 0x4f6032, 0x748447, 0x617239] },
  }),
  BLUE_CEDAR = likeA(CEDAR, {
    bole: { height: 10.5, clear: 1.5, lean: 0.35, wander: 0.1 },
    crown: { foot: 1.8, top: 12.6, reach: 4.2, lobes: 23, profile: [1, 0.98, 0.78, 0.5, 0.16] },
    wood: { girth: 0.34, colour: 0x71675d },
    leaf: { shade: 0.5, greens: [0x567060, 0x617b6b, 0x4a6354, 0x6c8576, 0x5b7565] },
  }),
  // the green one of dry hills: darker, its boughs in flat shelves
  LEBANON_CEDAR = likeA(BLUE_CEDAR, {
    bole: { height: 9.6, clear: 1 },
    crown: { foot: 1.3, top: 11.4, reach: 3.7, lobes: 21, profile: [1.02, 0.98, 0.72, 0.42, 0.12] },
    leaf: { greens: [0x4c5c39, 0x576841, 0x435233, 0x627249, 0x50613d] },
  }),
  // two bushes, grown as low trees: the one spreads over the ground in level boughs, the other is as broad as it is high
  JUNIPER = likeA(CEDAR, {
    bole: { height: 0.5, clear: 0.08, lean: 0.2, wander: 0.1 },
    crown: { foot: 0.12, top: 1.15, reach: 1.75, lobes: 17, size: [0.45, 0.8], flat: 0.5, profile: [1, 1.05, 0.9, 0.6, 0.3], light: 1500 },
    shoots: { step: 0.14, sight: 2, reached: 0.18, rise: 0.05, most: 1700 },
    wood: { girth: 0.07, colour: 0x5f5348, roots: 3, stubs: 0 },
    leaf: { card: 0.42, shade: 0.55, greens: [0x5a7048, 0x667c50, 0x4d623e, 0x728858, 0x5f7549] },
    far: { card: 0.85, cell: 0.55 },
  }),
  PRIVET = likeA(STREET_PLANE, {
    bole: { height: 0.6, clear: 0.12, lean: 0.1, wander: 0.08 },
    crown: { foot: 0.2, top: 1.45, reach: 0.72, lobes: 14, size: [0.32, 0.5], profile: [0.9, 1.1, 1.05, 0.8, 0.4], light: 1300 },
    shoots: { step: 0.12, sight: 1.6, reached: 0.14, rise: 0.22, most: 1500 },
    wood: { bark: BARKS.furrowed, girth: 0.05, colour: 0x6b6052, roots: 3, stubs: 0 },
    leaf: { tile: 'round', card: 0.24, shade: 0.55, greens: [0x64803a, 0x748f44, 0x567132, 0x849c50] },
    far: { tile: 'roundBough', card: 0.5, cell: 0.34 },
  }),
  WHITE_BIRCH = likeA(BIRCH, { leaf: { greens: [0x768e48, 0x829a52, 0x6a823f, 0x8ea45c, 0x7a924b] } }),
  // the same as it stands on a lawn for its first fifteen years: green almost to the grass, close with small leaves on hanging twigs
  YOUNG_BIRCH = likeA(WHITE_BIRCH, {
    bole: { height: 7, clear: 0.9, lean: 0.45, wander: 0.1 },
    crown: { foot: 1.3, top: 8.6, reach: 1.7, lobes: 26, size: [0.6, 1.05], profile: [0.8, 1.1, 1, 0.72, 0.22], light: 3600 },
    shoots: { step: 0.18, most: 4200 },
    wood: { girth: 0.075, least: 0.006 },
    leaf: { tile: 'round', card: 0.28, each: 5, hang: 0.55, greens: [0x65803d, 0x718c46, 0x587236, 0x7d9751, 0x6a8541] },
    far: { tile: 'roundBough', card: 0.85 },
  });

/**
 * The kinds there are, by name: each a species as `growTree` takes it, and the forms its trees are dealt from, as `STREET_TREES` has them.
 * @type {Readonly<Record<string, { species: object, forms: readonly object[] }>>}
 */
export const PARK_TREES = Object.freeze({
  plane: { species: PLANE, forms: [{}, form(PLANE, { height: 4.2 }, { foot: 2.7, top: 8.8, reach: 3.2, lobes: 19 })] },
  linden: { species: LINDEN, forms: [{}, form(LINDEN, { height: 4.8 }, { foot: 2.1, top: 7.4, reach: 2.3, lobes: 17 })] },
  maple: { species: MAPLE, forms: [{}, form(MAPLE, { height: 4.4 }, { foot: 2, top: 7.2, reach: 2.1, lobes: 15, light: 1700 })] },
  crimson: { species: CRIMSON, forms: [form(MAPLE, { height: 4.4 }, { foot: 2, top: 7.2, reach: 2.6, lobes: 19 })] },
  ash: { species: ASH, forms: [{}, form(ASH, { height: 5 }, { foot: 2.4, top: 8, reach: 2, lobes: 12, light: 1400 })] },
  rowMaple: { species: ROW_MAPLE, forms: [{}] },
  rowAsh: { species: ROW_ASH, forms: [{}] },
  birch: { species: WHITE_BIRCH, forms: [{}] },
  youngBirch: { species: YOUNG_BIRCH, forms: [{}] },
  poplar: { species: POPLAR, forms: [{}] },
  plum: { species: PLUM, forms: [{}, form(PLUM, { height: 2 }, { foot: 1.1, top: 4.6, reach: 1.9, lobes: 14 })] },
  blueSpruce: { species: BLUE_SPRUCE, forms: [{}] },
  blackPine: {
    species: BLACK_PINE,
    forms: [{}, form(BLACK_PINE, { height: 7 }, { foot: 1.6, top: 8, reach: 2.3, lobes: 16, light: 1900 })],
  },
  cedar: { species: BLUE_CEDAR, forms: [{}] },
  juniper: { species: JUNIPER, forms: [{}, form(JUNIPER, {}, { top: 0.85, reach: 2.1, lobes: 19 })] },
  privet: { species: PRIVET, forms: [{}] },
  willow: TREE_KINDS.willow,
  greenCedar: { species: LEBANON_CEDAR, forms: [{}] },
});

/**
 * Give named trees a place in the list that `standPlaceTrees` draws. Each form occupies one equal interval. Picking its middle keeps it in that interval when stored as a float.
 * @param {Record<string, { forms: readonly object[] }>} [kinds=PARK_TREES] The kinds in planting order.
 * @returns {{ forms: { name: string, index: number }[], pick: (name: string, share: number) => number }} `forms` in drawing order and `pick(name, share)` for the fifth number of a tree, given a share from 0 up to 1.
 */
export function treeForms(kinds = PARK_TREES) {
  const forms = [],
    ranges = new Map();
  for (const [name, kind] of Object.entries(kinds)) {
    const count = kind.forms.length;
    if (!count) throw new RangeError(`No forms for tree "${name}"`);
    ranges.set(name, { first: forms.length, count });
    for (let index = 0; index < count; index++) forms.push({ name, index });
  }
  function pick(name, share) {
    const range = ranges.get(name);
    if (!range) throw new RangeError(`Unknown tree "${name}"`);
    return (range.first + Math.min(range.count - 1, Math.floor(share * range.count)) + 0.5) / forms.length;
  }
  return { forms, pick };
}
