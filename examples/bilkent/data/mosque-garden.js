/**
 * The gardens of the mosque as the photographs and the map show them: what is laid, planted and built there. Bilkent's own.
 *
 * Lengths are metres in the frame of the mosque (`SITE` in ../mosque/site.js); those of the lawn and its beds in the frame of the west garden,
 * `[along the beds, up the path from the gallery]`.
 * @module
 */

/** The lawn that rises from the gallery to the walk of the street: so much that the paths come out level with it. */
export const LAWN = {
  outline: [[-12, 6], [-19, 45], [-18, 76], [-8, 89], [26, 90], [30, 67], [25, 24], [7, 6]], // prettier-ignore
  foot: [[0, 20], [20, 20]], // prettier-ignore
  climb: 0.063,
  blend: 13,
  look: { colour: 0x829150, wear: 0.22 },
};

/** The stuffs, the hedge and the flowers, the beds and the founder's tomb with its canopy. */
export const FLAGS = { surface: 'flags', colour: 0xdedbd0, wear: 0.16, seed: 2 },
  BAND = { surface: 'granite', colour: 0x66666a, wear: 0.2 },
  WALK = { surface: 'setts', colour: 0xc4bca9, wear: 0.35, seed: 3, follows: true },
  LIMESTONE = { surface: 'mottledTravertine', colour: 0xe4e3d7, wear: 0.23 },
  HEDGE = { thing: 'clippedBush', shape: 'box', stem: 0, long: 0.065, shaggy: 0.17, high: 0.42, deep: 1.58, leaf: 0x688036 },
  // The beds lengthen up the hill, with a break for the curved cross walk.
  BEDS = [[27, 5.8], [36, 7.4], [45, 8.4], [54, 10.1], [62, 11.4], [76, 13.6], [84, 15.2]], // prettier-ignore
  // The founder's tomb faces down the long path. Only the family stones and flowers are shown.
  // The middle of the slab walk to it, and where that begins by the way round the garden (road/91).
  TOMB_WALK = -48,
  TOMB_WALK_FROM = 53,
  TOMB = [[78.5, -50.3], [78.5, -45.7], [81.7, -42.5], [86.3, -42.5], [89.5, -45.7], [89.5, -50.3], [86.3, -53.5], [81.7, -53.5]], // prettier-ignore
  UNDER = 4.2,
  RIM = 3.34,
  BLOOM = {
    thing: 'grassTufts',
    count: 62,
    wide: 0.55,
    deep: 1.05,
    high: 0.23,
    flowers: 0.93,
    flower: [0xb22d23, 0xd8392a, 0x97231e],
    petal: 0.058,
    grass: [0x607136, 0x849343],
  },
  STONES = [[84, -48]];

/** The northern edge of the forecourt, where a low wall stands over the bank, with the half-round bay north of the portal in it (road/90, 91). */
export const NORTH_EDGE = [[-33.6, -73.2], [-28, -75.4], [-22.9, -76.6], [-8, -76.6], [-7.799, -77.891], [-7.208, -79.117], [-6.255, -80.216], [-4.988, -81.135], [-3.471, -81.826], [-1.78, -82.255], [0, -82.4], [1.78, -82.255], [3.471, -81.826], [4.988, -81.135], [6.255, -80.216], [7.208, -79.117], [7.799, -77.891], [8, -76.6], [22, -76.6], [37, -76.8]]; // prettier-ignore
/** The paved forecourt from the head of the drive to the way out. */
export const FORECOURT = [...NORTH_EDGE, [38.4, -70], [38, -62.6], [26, -62.2], [18.85, -63.9], [14.05, -63.9], [14.05, -69.85], [-14.05, -69.85], [-14.05, -63.9], [-18.85, -63.9], [-18.85, -53.95], [-16.9, -52], [-24, -52], [-24, -60], [-31.8, -65.4]]; // prettier-ignore
/** The dark bands across it, `[from, to]`. */
export const BANDS = [[[-19.4, -76.4], [-19.4, -64]], [[-27.4, -75.4], [-27.4, -62.6]], [[21, -76.4], [21, -63.4]], [[28.6, -76.5], [28.6, -62.5]], [[34.4, -76.6], [34.4, -62.7]], [[-8, -76.55], [8, -76.55]], [[-27.4, -69.8], [-15, -69.8]], [[21, -69.8], [34.4, -69.8]]]; // prettier-ignore
