/**
 * The gardens of the mosque as the photographs and the map show them: what is laid, planted and built there. Bilkent's own.
 *
 * Lengths are metres in the frame of the mosque (`SITE` in ../mosque/site.js); those of the lawn and its beds in the frame of the west garden,
 * `[along the beds, up the path from the gallery]`.
 * @module
 */

/** The lawn that rises from the gallery; how steeply is estimated. */
export const LAWN = {
  outline: [[-12, 6], [-19, 45], [-18, 79], [-8, 94], [26, 95], [30, 67], [25, 24], [7, 6]], // prettier-ignore
  foot: [[0, 20], [20, 20]], // prettier-ignore
  climb: 0.04,
  blend: 13,
  look: { colour: 0x829150, wear: 0.22 },
};

/** The stuffs, the hedge and the flowers, the beds and the founder's tomb with its canopy. */
export const FLAGS = { surface: 'flags', colour: 0xdedbd0, wear: 0.16, seed: 2 },
  BAND = { surface: 'granite', colour: 0x66666a, wear: 0.2 },
  WALK = { surface: 'setts', colour: 0xb4a59e, wear: 0.35, seed: 3, follows: true },
  LIMESTONE = { surface: 'mottledTravertine', colour: 0xe4e3d7, wear: 0.23 },
  HEDGE = { thing: 'clippedBush', shape: 'box', stem: 0, long: 0.065, shaggy: 0.17, high: 0.42, deep: 1.58, leaf: 0x688036 },
  // The beds lengthen up the hill, with a break for the curved cross walk.
  BEDS = [[27, 5.8], [36, 7.4], [45, 8.4], [54, 10.1], [62, 11.4], [76, 13.6], [84, 15.2]], // prettier-ignore
  // The founder's tomb faces down the long path. Only the family stones and flowers are shown.
  TOMB = [[78.5, -43.3], [78.5, -38.7], [81.7, -35.5], [86.3, -35.5], [89.5, -38.7], [89.5, -43.3], [86.3, -46.5], [81.7, -46.5]], // prettier-ignore
  UNDER = 4.2,
  RIM = 3.34,
  BLOOM = { thing: 'grassTufts', count: 42, wide: 0.5, deep: 0.68, high: 0.23, flowers: 0.93, flower: [0xb22d23, 0xd8392a, 0x97231e], petal: 0.058, grass: [0x607136, 0x849343] },
  STONES = [[84, -42.05], [84, -39.95]]; // prettier-ignore
