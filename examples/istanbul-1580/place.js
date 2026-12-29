/**
 * Istanbul 1580 in numbers: the town wall of Galata with its towers and gates, its lanes, and the points from which the place is seen. Metres from
 * 41.02563 N, 28.97417 E, x to the east, z to the south, as the ground (`examples/galata-ground/`) has them.
 *
 * The lanes and the surviving piece of the wall: Map data © OpenStreetMap contributors, https://www.openstreetmap.org/copyright, under the Open
 * Database License (ODbL 1.0), which holds for this file. Changed: only what may be old is kept, and it is narrower. Where the wall ran beyond that
 * piece, how high it stood and where its gates were is a guess from the names of the streets that lie in its ditch today.
 */
import { OLD_WALL, STREETS } from '../galata-ground/map.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

/** On its page and over its map. */
export const name = 'Istanbul 1580';
/** Decides what no source tells: which house stands where, and of what. */
export const seed = 1580;

/** The wall from the shore in the east over the hill to the shore in the west, its outside on the right. */
export const WALL = Object.freeze({
  // prettier-ignore
  line: [[352, 178], [330, 110], [262, 44], [172, 14], [141, 38], [96, 34], [64, 14],
    ...readMapLine(OLD_WALL), [-34, -17], [-63, -53], [-100, -93], [-176, -84], [-262, -8], [-330, 84], [-352, 176]],
  high: 9.2,
  thick: 2.25,
  stone: 0xa59a88,
});

/** The lower wall along the harbour, and the gates in it: guesses, as nothing of it is left. */
export const SEA_WALL = Object.freeze({
  // prettier-ignore
  line: [[352, 178], [348, 322], [300, 352], [250, 380], [180, 408], [100, 426], [40, 410], [-30, 400], [-100, 410], [-160, 396], [-240, 384], [-300, 358], [-348, 344], [-352, 176]],
  gates: [
    [-232, 385],
    [-100, 410],
    [-30, 400],
    [100, 426],
    [215, 394],
  ],
  high: 6.4,
  thick: 1.8,
});

/** Its ditch: metres from the wall's face to its near edge, its breadth and its depth. */
export const DITCH = Object.freeze({ from: 4, wide: 13, deep: 5.2 });

/** The way out of the great gate by the tower, and of the small one at the head of the stepped street: a point of the wall for each. */
export const GATES = Object.freeze([
  { name: 'The great gate of the tower', at: [-9, -26], wide: 3.4, high: 5.2 },
  { name: 'The small gate of the tower', at: [47, 2.6], wide: 2.6, high: 4.2 },
]);

/** What both gates are besides: how much thicker and higher than the wall, metres, and how far their leaves stand open, radians. */
export const GATEHOUSE = Object.freeze({ deeper: 1.6, over: 2.6, ajar: 1.25 });

/** The unfenced burial ground before the ditch, among cypresses, and the track through it to the north. */
export const GRAVES = Object.freeze({
  // prettier-ignore
  points: [[-100, -138], [-54, -84], [-20, -58], [14, -56], [40, -72], [52, -118], [10, -150], [-50, -160]],
  count: 230,
  facing: 0.55,
});
// The mosques are of fine cut stone, with slim columns under the pointed arches of their porch.
const CUT_STONE = { stuff: 'stone', courses: { whole: 0 }, parts: { porch: { column: 0.21, pointed: 0.62, pier: 0.4 } } };
/** Houses of prayer, `[x, z, the way their doors look]` with the words of a domed hall, or of a `gabled` one. The little one by the tower is a guess; the others are known. */
export const HALLS = Object.freeze([
  { name: 'The mosque on the steps', at: [40, 48, -1.2], wide: 8.5, porch: 3, tower: 16, wall: 0xb8ac98, ...CUT_STONE },
  {
    name: 'The church of the friars',
    form: 'gabled',
    at: [-66, 68, 2.1],
    wide: 8.5,
    deep: 17,
    high: 7.5,
    bells: 1,
    apse: true,
    wall: 0xb9a98c,
    roof: 0x9a5a42,
  },
  { name: 'The mosque of the governor', at: [118, 236, 2.4], wide: 13, high: 7, porch: 5, tower: 24, wall: 0xc4b9a6, ...CUT_STONE },
  { name: 'The baths', at: [-128, 214, 0.2], wide: 12, high: 4.2, drumHigh: 0, lights: 36, ends: 'none' },
  { name: 'The mosque of the harbour', at: [30, 330, 1.9], wide: 11, high: 6.4, porch: 3, tower: 21, wall: 0xbdb19c },
]);
/** Fountains in walls, with the words of each. The hill has little water of its own. */
export const FOUNTAINS = Object.freeze([
  { name: 'The fountain of the yard', at: [-19.5, -4, 1.45], wide: 2.7, tablet: true, eaves: 0.55 },
  { name: 'The fountain on the lane', at: [27.5, 24, -0.8], wide: 2.2, high: 2.3, tablet: true },
]);

/** What stands about: `[thing, x, z, the way it faces, its words]`. */
export const ABOUT = Object.freeze([
  ['barrel', -13.4, -16.4, 0], ['barrel', -12.6, -16.9, 0], ['crate', -14.4, -15.7, 0.3], ['bench', -10.6, -14.6, 0.6],
  ['woodpile', -21, 9, 1.4], ['choppingBlock', -19.4, 10.6, 0], ['ladder', -20.6, 0.4, 1.4], ['strawBale', -17, -11, 0.5], ['strawBale', -17.6, -9.9, 0.7],
  ['bundle', -16.2, 3.2, 0.2], ['bundle', -15.6, 4, 1.1], ['ropeCoil', 9, 18.6, 0], ['ropeCoil', 9.8, 18.9, 0], ['netHeap', 10.8, 19.4, 0.4], ['amphora', 21.6, 15.4, 0], ['amphora', 21.9, 15.9, 0],
  ['clothesline', 31, 17, 0.4], ['well', -4, 21, 0], ['trough', -15, -52, 0.4], ['handledCrate', 13.2, 16.6, 0.5], ['strawBale', 38.4, 11.4, 0.3], ['strawBale', 39.3, 12.2, 1.1], ['trough', 36.6, 11.6, -0.4],
]); // prettier-ignore

/** The market by the small gate: along what its stalls stand, what is sold there, and who sells and buys. */
export const MARKET_PLACE = Object.freeze({
  lines: [
    { line: [[19, 3.4], [36, 1], [46, 1.8]], every: 3.3, of: ['fruit', 'spices', 'greens', 'bread', 'fruit', 'corn', 'cloth'] },
    { line: [[45, 9.4], [36, 8.4], [27, 10.4], [19.5, 14.2]], every: 3.4, of: ['pots', 'fish', 'greens', 'copper', 'fruit', 'cloth', 'spices'] },
    { line: [[15.4, -8.4], [17.4, 1.4]], every: 3.4, of: ['cloth', 'bread', 'copper'] },
    { line: [[21, -5.6], [35, -5.4]], every: 3.5, of: ['corn', 'pots', 'greens', 'cloth'] },
  ],
  laid: 0.3,
  seated: 0.5,
  sellers: ['greek', 'armenian', 'jew of spain', 'townsman', 'greek of the harbour'],
  buyers: ['woman in the street', 'greek woman', 'townsman', 'greek', 'merchant', 'woman in the street', 'frank'],
}); // prettier-ignore
/** What has fallen on its ground, and on the quay's. */
export const FALLEN = Object.freeze([
  { thing: 'straw', count: 46, area: [14, -7, 47, 14], words: { bed: false, wide: 1.8, deep: 1.4, long: 0.2, stalks: 70 } },
  { thing: 'straw', count: 5, area: [35, 9.5, 41, 13], words: { bed: false, wide: 1.5, deep: 1.3, long: 0.26, stalks: 260 } },
]);

/** Fires in the open: the guard's at the great gate, and on the shore the ones under the pitch, with a watchman's beside each. */
export const FIRES = Object.freeze([
  { thing: 'brazier', x: -13.2, z: -13.4 }, { thing: 'brazier', x: 44.6, z: 5.6 },
  { thing: 'cookfire', x: 21.4, z: 414.6, smoke: 0.6 }, { thing: 'cookfire', x: 5, z: 415.2, smoke: 0.8 }, { thing: 'cookfire', x: -76, z: 419.6, smoke: 0.8 }, { thing: 'cookfire', x: 79, z: 436.6, smoke: 0.8 },
  { thing: 'brazier', x: -33.4, z: 404.4 }, { thing: 'brazier', x: 95.6, z: 430.6 }, { thing: 'brazier', x: -103.6, z: 414.4 },
]); // prettier-ignore
/** The lanterns on poles: along the quay every so many metres, on every stage at least so long, round the market and before the mosque. */
export const POLES = Object.freeze({
  every: 15,
  stages: 15,
  points: [[17.6, 12, 0.9], [29.6, 6.4, 0], [41, 5.8, 0], [24.6, -3.2, 2.4], [27.6, 45.6, 1.2], [-12.4, 10.4, 2.2], [6.6, 14.6, 0.4], [61.6, 4.6, 1.5]],
}); // prettier-ignore

/** The lanterns that hang at the doors: at what share of the houses, and how high. A street had no other light. */
export const LANTERN = Object.freeze({ share: 0.6, up: 2.0, out: 0.4 });
/** Their light: how strong, how far it goes, and its colour, of oil behind oiled paper. */
export const LANTERN_LIGHT = Object.freeze({ light: 3.4, reach: 8.5, color: 0xffa84f, halo: 2.2 });
/** The sky at the sea's edge as the sun sinks: rose and gold toward it, blue overhead, so that a lane still has light after sunset. Linear RGB. */
export const EVENING = Object.freeze({
  duskZen: [0.2, 0.27, 0.52],
  duskHor: [0.86, 0.5, 0.3],
  blueZen: [0.09, 0.16, 0.4],
  blueHor: [0.27, 0.28, 0.42],
  cloudRose: [1, 0.56, 0.36], // amber, not pink
});

/** What people keep before their houses, a bench oftener than the rest. */
export const BEFORE_DOORS = Object.freeze(['bench', 'bench', 'jars', 'jars', 'barrel', 'basket', 'basket', 'openSack', { thing: 'crate', words: { wood: 0x8a7054 } }, 'bucket', 'stool', 'amphora', 'logBasket', 'handledCrate']); // prettier-ignore

// When the crier calls to the mosque: at noon, in the afternoon and at sunset; people stand before it from a little earlier until it has filled.
const CALLED = [[11.4, 0], [11.9, 1], [12.7, 0.2], [13.6, 0], [15.2, 0], [15.7, 1], [16.4, 0], [18, 0], [18.4, 1], [19, 0]], // prettier-ignore
  MARKET = [[6, 0], [7.5, 1], [11, 0.9], [13, 0.4], [16, 0.8], [18, 0.3], [19, 0]], // prettier-ignore
  LANE = [[6.5, 0], [8, 0.8], [12, 0.6], [14, 0.8], [17, 1], [19, 1], [20.2, 0]]; // prettier-ignore
/** Where people stop and talk, by the hour: `count` of them round `x, z`. */
export const MEETINGS = Object.freeze([
  ...[[13.2, 7.4, 3], [14, 13.4, 2], [24, 6.4, 2], [33.4, 4.6, 3], [11.2, 12.6, 4], [8.6, 8.8, 2], [41, 6.6, 2]].map(([x, z, count]) => ({ x, z, count, hours: MARKET })),
  ...[[31.4, 51.2, 4], [29.8, 48.6, 3], [32.6, 54.4, 3], [31.8, 45.4, 2]].map(([x, z, count]) => ({ x, z, count, hours: CALLED })),
  ...[[-2, 18.2, 3], [-13.4, 9.6, 2], [4.6, 17.6, 2], [-2.4, 25.2, 3]].map(([x, z, count], i) => ({ x, z, count, turn: i, hours: 0.6 })),
  ...[[0.6, 79.5, 4], [5.4, 76, 2], [7.4, 66, 3], [62.2, 60, 2], [63, 96, 3]].map(([x, z, count], i) => ({ x, z, count, turn: i * 1.3, hours: LANE })), // at the doors
  { x: -8.6, z: 17.2, count: 3, rest: 'cross', hours: [[13, 0], [14, 1], [18, 1], [19.5, 0]], at: { chat: 3 } }, // in the shade of the tower
]); // prettier-ignore
/** The lines at the fountains, from the spout back; each fills a jar. */
export const QUEUES = Object.freeze([
  { line: [[-17.6, -3.8], [-12.4, -3.2]], serves: 26, hours: [[5, 0], [6.5, 1], [10, 0.6], [16, 0.7], [18, 1], [20, 0]] },
  { line: [[26.2, 25.4], [24.4, 27.4]], serves: 24, hours: [[5, 0], [6.5, 1], [10, 0.5], [17, 1], [20, 0]] },
]); // prettier-ignore
/** The open ground about the tower, by the ways people take over it. */
export const SQUARES = Object.freeze([
  { line: [[-9, -22], [-13, -8], [-12, 6], [-4, 15], [8, 16]], width: 6 },
  { line: [[8, 16], [15, 12], [22, 6.8], [36, 4.8], [46, 5.4]], width: 8, surface: 'ruts' }, // the market's, by cartwheels and hoofs
  { line: [[8, 16], [22, 24], [28, 40], [31, 50]], width: 3 },
]); // prettier-ignore

/** The slope before the ditch: stones that lie about (how many, how large, within which corners), and what grows there by the patch. */
export const SLOPE = Object.freeze({
  stones: { count: 150, size: [0.25, 1.1], area: [-170, -250, 150, -48] },
  // prettier-ignore
  brush: [
    { at: [-70, -120], wide: 90, deep: 70, grows: ['broom', 'sage', 'thistle', 'asphodel', 'bush'], count: 190, size: 1.3 },
    { at: [60, -110], wide: 80, deep: 80, grows: ['broom', 'bramble', 'thistle', 'bush'], count: 180, size: 1.4 },
    { at: [-20, -190], wide: 170, deep: 70, grows: ['bramble', 'broom', 'gorse', 'bush'], count: 200, size: 1.9 },
    { at: [-28, -40], wide: 40, deep: 7, grows: ['nettle', 'bramble', 'thistle', 'sage'], count: 60, size: 0.7 }, // in the ditch
    { at: [24, -30], wide: 36, deep: 9, grows: ['nettle', 'bramble', 'willowherb'], count: 50, size: 0.7 },
  ],
});

/** The bare ground about the tower: small stones worked out of it, and what grows where nobody steps, at the foot of the walls. */
export const TRODDEN = Object.freeze({
  stones: { count: 260, size: [0.06, 0.34], area: [-24, -24, 34, 28] },
  // prettier-ignore
  brush: [
    { at: [-18, 9], wide: 9, deep: 7, grows: ['plantain', 'dandelion', 'bunchGrass', 'nettle'], count: 60, size: 0.34 },
    { at: [3, -13.5], wide: 26, deep: 5, grows: ['bunchGrass', 'plantain', 'thistle', 'nettle'], count: 90, size: 0.38 },
    { at: [-19, -14], wide: 7, deep: 10, grows: ['nettle', 'bunchGrass', 'yarrow'], count: 60, size: 0.42 },
    { at: [2, 24], wide: 20, deep: 4, grows: ['plantain', 'bunchGrass'], count: 50, size: 0.3 },
  ],
});

/** The trodden shore between the harbour wall and the water: stones of the beach, and weeds at the wall's foot. */
export const SHORE = Object.freeze({
  stones: { count: 1500, size: [0.1, 0.5], to: 15 }, // within so many metres of the way along it
  edge: { count: 1300, size: [0.25, 1.05], to: 2.2 }, // and the large ones thrown down at the water's edge, which hold it
  // prettier-ignore
  brush: [
    { at: [-62, 407], wide: 40, deep: 3, grows: ['nettle', 'bunchGrass', 'plantain'], count: 90, size: 0.4 },
    { at: [10, 408], wide: 36, deep: 3, grows: ['bunchGrass', 'thistle', 'plantain'], count: 80, size: 0.36 },
    { at: [68, 421], wide: 30, deep: 3, grows: ['nettle', 'yarrow', 'bunchGrass'], count: 70, size: 0.4 },
    { at: [-128, 408], wide: 30, deep: 3, grows: ['bunchGrass', 'plantain'], count: 70, size: 0.36 },
  ],
});

/** What lies along the shore, waiting for a ship or a porter: every so many metres, between how many from the water, how many places are taken, and of what. */
export const LANDED = Object.freeze([
  { every: 3.6, back: [4.4, 9], taken: 0.85, of: ['casks', 'sacks', 'bales', 'crates', 'jars', 'casks', 'wood', 'kegs'] },
  { every: 4.4, back: [15.4, 16.6], taken: 0.8, of: ['wood', 'baskets', 'casks', 'crates', 'sacks'] },
]);
/** What the fishermen and the boatmen have there: a thing, every so many metres, between how many from the water. */
export const ON_THE_STRAND = Object.freeze([
  { thing: 'netRack', every: 21, back: [5, 7], taken: 0.7, turns: 0.3 },
  { thing: 'ropeCoil', every: 9, back: [3.4, 6], taken: 0.6 },
  { thing: 'netHeap', every: 17, back: [3.6, 7], taken: 0.6 },
  { thing: 'handledCrate', every: 13, back: [4, 8], taken: 0.6 },
  { thing: 'basket', every: 10, back: [4, 8.6], taken: 0.6 },
  { thing: 'driftwood', every: 21, back: [2.4, 4], taken: 0.5 },
  { thing: 'trough', every: 73, back: [15.8, 16.2], taken: 1, turns: 0.05 },
  { thing: 'bench', every: 38, back: [16, 16.4], taken: 0.8, turns: 0.05 },
]);

/** The herds that graze there: goats among the graves, and sheep that a boy drives. */
export const HERDS = Object.freeze([
  { kind: 'goat', x: -34, z: -92, radius: 16, count: 11, size: 0.8, tones: [0x4a3a2e, 0xb5a68c, 0x2b2623, 0x8a6a4a] },
  { kind: 'sheep', x: 44, z: -128, radius: 26, count: 34, size: 0.85, tones: [0xcfc4ac, 0xbfb299, 0xd8cfba, 0x5a4a3c] },
  { kind: 'sheep', x: -112, z: -176, radius: 30, count: 28, size: 0.85, tones: [0xcfc4ac, 0xc6b99f, 0x4c4036] },
  { kind: 'pack mule', x: 37.4, z: 13, radius: 1.2, count: 2, size: 0.94, tones: [0x5a4636, 0x3e3128] }, // behind the market
  { kind: 'pack mule', x: -6, z: 407.6, radius: 1.4, count: 2, size: 0.94, tones: [0x5a4636, 0x6e5a48] }, // and at the gate of the harbour
]);
/** Dogs and cats of nobody's: how many of each go about which point, within how many metres. */
export const STRAYS = Object.freeze([{ about: [0, 20], reach: 120, dog: 6, cat: 7 }, { about: [10, 412], reach: 120, dog: 7, cat: 3 }]); // prettier-ignore
/** Birds: what they are, how many, about which point `[x, over the sea, z]`, how far round, how deep, at how many metres a second. */
export const FLOCKS = Object.freeze([
  { kind: 'pigeon', count: 22, at: [4, 88, -4], reach: 26, deep: 9, pace: 9 },
  { kind: 'gull', count: 12, at: [40, 58, 90], reach: 70, deep: 16, pace: 8 },
  { kind: 'gull', count: 16, at: [30, 22, 540], reach: 110, deep: 14, pace: 8 },
  { kind: 'gull', count: 18, at: [14, 9, 436], reach: 34, deep: 5, pace: 7 }, // over what the fishermen throw away
]);

/** Trodden ways outside the wall. */
export const TRACKS = Object.freeze([
  // prettier-ignore
  { name: 'The track to the hills', line: [[-8, -27], [-14, -45], [-6, -70], [4, -104], [2, -150], [18, -210], [26, -330]], width: 2.6 },
  { name: 'The way round the ditch', line: [[-14, -45], [-44, -72], [-84, -118], [-150, -160]], width: 1.6 }, // prettier-ignore
  { name: 'The way to the small gate', line: [[47, 2], [52, -22], [30, -52], [-6, -70]], width: 1.7 }, // prettier-ignore
]);

const NOT_YET = /Fırçacı|Serdar|Hendek|Hendeği|Galip Dede|Şahkapısı|Meşrutiyet|Belediye|Kamondo/, // the ditch, the graves and all beyond, and what was cut through later
  MOST = 4.2, // metres: no lane of the old town was broader
  STEPPED = 'Yüksekkaldırım Caddesi'; // its name says so: the high pavement

/** More lanes, which no map tells: the made ground of the harbour behind its wall, and the hollow under the tower. */
export const GUESSED = Object.freeze([
  // prettier-ignore
  { width: 3.4, line: [[318, 316], [250, 352], [180, 380], [100, 398], [40, 384], [-30, 374], [-100, 384], [-160, 370], [-240, 358], [-316, 326]] },
  {
    width: 2.6,
    line: [
      [-214, 284],
      [-232, 358],
      [-232, 380],
    ],
  },
  {
    width: 2.6,
    line: [
      [-112, 314],
      [-100, 384],
      [-100, 405],
    ],
  },
  {
    width: 2.6,
    line: [
      [-34, 318],
      [-30, 374],
      [-30, 395],
    ],
  },
  {
    width: 2.6,
    line: [
      [62, 330],
      [70, 390],
    ],
  },
  {
    width: 2.6,
    line: [
      [84, 322],
      [100, 398],
      [100, 420],
    ],
  },
  {
    width: 2.4,
    line: [
      [-216, 330],
      [-160, 342],
      [-106, 350],
      [-32, 346],
      [38, 354],
      [92, 362],
      [160, 346],
      [232, 306],
      [300, 262],
    ],
  },
  {
    width: 2.6,
    line: [
      [150, 272],
      [160, 346],
      [180, 380],
    ],
  },
  {
    width: 2.6,
    line: [
      [196, 238],
      [232, 306],
      [250, 352],
    ],
  },
  {
    width: 2.6,
    line: [
      [246, 192],
      [300, 262],
      [318, 316],
    ],
  },
  {
    width: 2.4,
    line: [
      [-298, 124],
      [-316, 200],
      [-312, 326],
    ],
  },
  {
    width: 2.4,
    line: [
      [-240, 184],
      [-290, 226],
      [-314, 262],
    ],
  },
  {
    width: 2.4,
    line: [
      [-234, 262],
      [-280, 300],
      [-314, 306],
    ],
  },
  {
    width: 2.2,
    line: [
      [-46, 8],
      [-50, 30],
      [-42, 50],
    ],
  },
  {
    width: 2.2,
    line: [
      [-104, 26],
      [-94, 62],
      [-104, 100],
      [-122, 130],
    ],
  },
  {
    width: 2.2,
    line: [
      [-42, 50],
      [-34, 84],
      [-38, 120],
      [-30, 168],
    ],
  },
  {
    width: 2.2,
    line: [
      [-94, 62],
      [-66, 52],
      [-50, 30],
    ],
  },
  {
    width: 2.2,
    line: [
      [-34, 84],
      [-4, 98],
    ],
  },
  {
    width: 2.2,
    line: [
      [-104, 100],
      [-38, 120],
    ],
  },
  {
    width: 2.4,
    line: [
      [64, 30],
      [104, 52],
      [150, 54],
      [196, 34],
      [256, 62],
    ],
  },
  {
    width: 2.2,
    line: [
      [150, 54],
      [148, 82],
    ],
  },
  {
    width: 2.2,
    line: [
      [196, 34],
      [192, 100],
    ],
  },
]);

/** Its lanes: the streets of today that may be as old, as narrow as they were. */
export const LANES = Object.freeze([
  ...STREETS.filter(street => !NOT_YET.test(street.name ?? 'Hendek')).map(({ name: called, width, line }) => ({
    name: called,
    width: Math.min(MOST, width * 0.6),
    line: readMapLine(line),
    ...(called === STEPPED && { riser: 0.15 }),
  })),
  ...GUESSED,
]);

const DOOR = -2.63, // the way their doors look, away from Mecca
  PALE = 0xe2dac8,
  SCHOOL = [-22, 22].map(ahead => [40, ahead]); // the two ranges of a small foundation

// The palace's point, within its wall.
// prettier-ignore
const PARK = [[500, 950], [495, 1150], [470, 1400], [500, 1640], [530, 1790], [600, 1850], [820, 1880], [985, 1840], [1040, 1500], [1000, 1080], [900, 975]];
// The great mosques.
// prettier-ignore
const GREAT = [
    // Süleyman's, finished in 1557: four towers for the fourth sultan of the city, and ten balconies; its schools go down the hill in steps
    { x: -869, z: 1043, turn: DOOR, dome: 26.5, high: 53, court: 46, wall: PALE, towers: [{ at: 'door', high: 52, wide: 4, balconies: [0.62, 0.81, 1] }, { at: 'court', high: 40, wide: 3.3, balconies: [0.76, 1] }],
      around: [[92, -34, 40, 38], [92, 14, 40, 38], [90, 62, 34, 34], [58, 118, 48, 40], [4, 122, 44, 40], [-48, 118, 42, 38], [-96, 24, 36, 34], [-96, -22, 36, 34]], tombs: [[0, -62, 15, 17], [22, -58, 11, 13]] },
    // the great church, a mosque since 1453: a flat dome, piers like houses, and by now four towers that are not alike
    { x: 489, z: 1901, turn: -2.12, dome: 31.5, high: 55.6, domeRise: 0.4, drum: 0.13, windows: 40, low: 0.42, aisle: 20, aisleDomes: 0, buttresses: { wide: 9.5 }, turrets: false, wall: 0xd3b7a2, towers: [{ at: 'door', high: 44, wide: 6, balconies: [1], out: 2, wall: PALE }, { at: 'back', side: 'left', high: 42, wide: 4.6, balconies: [1], out: 2, wall: 0xb0705a }, { at: 'back', side: 'right', high: 42, wide: 3.6, balconies: [1], out: 2, wall: PALE }],
      around: [[-62, 74, 36, 30]], tombs: [[52, 4, 15, 16], [54, -22, 13, 14]] },
    // Bayezid's, of 1506, its towers far out on their wings
    { x: -747, z: 1704, turn: DOOR, dome: 16.8, high: 37, court: 36, wall: PALE, towers: [{ at: 'door', high: 33, wide: 3.2, balconies: [1], out: 17 }], around: [[84, 60, 42, 36], [-66, 34, 34, 26]], tombs: [[0, -46, 11, 12]] },
    // the Conqueror's as it was before the earthquake of 1766: one half-dome, behind, and eight schools in two rows
    { x: -2050, z: 653, turn: DOOR, dome: 26, high: 44, halves: ['back'], court: 42, wall: PALE, towers: [{ at: 'door', high: 36, wide: 3.6, balconies: [1] }],
      around: [-1, 1].flatMap(side => [-62, -22, 18, 58].map(ahead => [side * 112, ahead, 46, 34])).concat([[-52, -128, 40, 36], [52, -128, 44, 40]]), tombs: [[0, -60, 15, 15], [22, -58, 11, 12]] },
    // the Prince's, of 1548: four half-domes
    { x: -1435, z: 1305, turn: DOOR, dome: 19, high: 37, halves: ['front', 'back', 'left', 'right'], court: 38, wall: PALE, towers: [{ at: 'door', high: 38, wide: 3.1, balconies: [0.74, 1] }], around: [[-74, 46, 36, 32], [-78, 4, 32, 28]], tombs: [[0, -44, 11, 15], [18, -50, 9, 12]] },
    // Selim's on the fifth hill: a broad low dome on a plain cube
    { x: -1918, z: -94, turn: DOOR, dome: 24.5, high: 33, domeRise: 0.36, drum: 0.1, windows: 24, halves: [], aisle: 0, low: 0.62, turrets: false, rows: 1, court: 30, wall: PALE, towers: [{ at: 'door', high: 30, wide: 3, balconies: [1] }], around: SCHOOL.map(([aside, ahead]) => [aside, ahead, 30, 26]), tombs: [[0, -42, 14, 14]] },
    // Rüstem the vizier's, on its terrace over the market by the water
    { x: -458, z: 883, turn: DOOR, dome: 15.2, high: 29, halves: ['left', 'right'], drum: 0.14, windows: 24, low: 0.5, aisle: 3, aisleDomes: 0, wall: PALE, towers: [{ at: 'door', side: 'right', high: 28, wide: 2.6, balconies: [1] }] },
  ];

/**
 * The old city over the water as it stood about 1580, by true place and size. `halls` are its great mosques, `[x, z]` with the words of `greatDomedHall`;
 * `around` what belongs to each: schools, a kitchen, a hospital, `[aside, ahead, wide, deep]` from its middle as one stands in its door; `tombs`,
 * `[aside, ahead, size, height]`. Where a measure is not known it is a guess. No six towers beside the great church yet, and no mosque at the landing.
 */
export const OLD_CITY = Object.freeze({
  halls: GREAT,
  // smaller ones, churches made mosques, baths and markets under their domes: `[x, z, size, height, tower]`
  // prettier-ignore
  domes: [
    [-165, 2542, 26, 17, 28], [584, 1747, 30, 32, 0], [-258, 1636, 24, 19, 30], [-350, 1903, 22, 20, 30], [-207, 2280, 22, 22, 32], [-1173, 1370, 20, 19, 24], [-1425, 647, 34, 24, 26],
    [-333, 1014, 14, 12, 22], [-620, 1180, 13, 11, 20], [-80, 1130, 13, 10, 21], [180, 1260, 14, 11, 22], [-1010, 760, 14, 11, 21], [-1240, 420, 13, 11, 20], [-1620, 300, 15, 12, 23],
    [-1700, 900, 14, 11, 21], [-980, 1420, 15, 12, 22], [-420, 1380, 14, 11, 21], [120, 1560, 13, 11, 20], [-1900, 1180, 14, 12, 21], [-1150, 1750, 16, 12, 23], [-120, 1780, 18, 11, 0],
    [-560, 1660, 26, 12, 0], [-530, 1690, 26, 12, 0], [-500, 1650, 22, 11, 0], [-700, 1010, 22, 9, 0], [-960, 850, 18, 9, 0], [260, 1700, 20, 10, 0], [330, 1080, 13, 10, 21], [20, 990, 12, 9, 19],
    [-1330, 960, 13, 11, 21], [-210, 960, 12, 9, 19], [390, 1560, 14, 11, 22],
  ],
  // the rest of it, as `buildFarShore` takes them; an `outline` with a `shore` begins with the harbour's from the one x to the other
  // prettier-ignore
  things: [
    // the palace on its point: the tower of justice, the chimneys of its kitchens, its courts, and its wall down to the water on both sides
    { kind: 'tower', x: 790, z: 1470, width: 9, height: 26, cap: 'cone', stone: PALE },
    ...Array.from({ length: 10 }, (_, i) => ({ kind: 'tower', x: 842 + i * 4, z: 1560 + i * 13, width: 7, height: 15, cap: 'cone', stone: PALE })),
    { kind: 'cells', x: 742, z: 1590, width: 96, deep: 150, turn: 0.3, height: 6, every: 8, stone: PALE },
    { kind: 'cells', x: 800, z: 1420, width: 84, deep: 92, turn: 0.3, height: 7, every: 9, stone: PALE },
    { kind: 'domes', x: 715, z: 1352, size: 17, height: 18, turn: 0.3 },
    { kind: 'domes', x: 868, z: 1372, size: 14, height: 14, turn: 0.3 },
    { kind: 'roofs', outline: [[690, 1400], [760, 1360], [760, 1520], [700, 1560]], heights: [6, 11], every: 15, tiled: 0.1, walls: [PALE, 0xd6cdb9], windows: 0.4 },
    { kind: 'wall', line: [[500, 935], [495, 1150], [470, 1400], [500, 1640], [530, 1790], [600, 1850], [820, 1880], [985, 1840]], height: 9, every: 60, stone: 0xb0a48e },
    // the inns of the merchants round the covered market and down to the water, a court with rooms over an arcade: some by name, the sizes guessed
    ...[
      [-330, 1210, 62, 48, 0.2], [-415, 1265, 50, 44, 0.5], [-250, 1130, 48, 40, -0.1], [-165, 1040, 46, 40, 0.1], [-455, 1000, 52, 40, 0.3], [-560, 1100, 44, 38, 0.4],
      [-600, 1590, 50, 42, 0.1], [-440, 1560, 56, 46, 0.3], [-650, 1470, 42, 36, -0.2], [-380, 1130, 40, 34, 0.2], [-90, 1230, 46, 38, 0], [-790, 880, 44, 36, 0.6],
    ].map(([x, z, width, deep, turn], i) => ({ kind: 'cells', x, z, width, deep, turn, height: 9.5 + (i % 3) * 1.6, every: 6.5, stone: [0xb5a78c, 0xa79c88, 0xc4b69b][i % 3] })),
    // the place of the old races with its obelisk
    { kind: 'tower', x: 112, z: 2150, width: 3.4, height: 20, stone: 0xb99a86 },
    { kind: 'tower', x: 96, z: 2215, width: 4, height: 30, stone: 0x9c9080 },
    { kind: 'arches', x: -1540, z: 1040, length: 900, height: 27, turn: -0.39, stone: 0xa79c88 },
    { kind: 'roofs', shore: [-1000, 480], away: 28, outline: [[455, 1350], [-300, 1480], [-1040, 1480]], heights: [4.5, 8], every: 12, gardens: 0.22, tiled: 0.98, windows: 0.35 },
    { kind: 'roofs', outline: [[455, 1350], [485, 1650], [515, 1810], [590, 1870], [900, 1910], [820, 2180], [600, 2350], [-300, 2540], [-1400, 2560], [-1500, 1480], [-300, 1480]], heights: [4.5, 8], every: 17, gardens: 0.3, tiled: 0.98, windows: 0.06 },
    { kind: 'roofs', shore: [-1560, -1000], away: 28, outline: [[-1040, 1480], [-1500, 1480], [-2400, 1480], [-2300, -400]], heights: [4.5, 8], every: 16, gardens: 0.34, tiled: 0.98, windows: 0.1 },
    // the harbour's wall
    { kind: 'wall', shore: [-1560, 960], away: 21, height: 9, every: 62, stone: 0xb0a48e },
    // sheds, workshops and landing stages between the wall and the water
    { kind: 'roofs', shore: [-1400, 440], away: 5, until: 17, outline: [], heights: [2.6, 4.5], every: 8.5, gardens: 0.2, tiled: 0.9, windows: 0.1 },
  ],
  open: [[112, 2170, 75]], // where no house stands
  // the palace's gardens, `[x, z]`: nothing but trees
  park: PARK,
  // cypresses and plane trees among the houses, as every painter of the time drew it, and thick about the palace but for its courts
  // prettier-ignore
  groves: [
    { points: [[-1790, 350], [510, 350], [510, 2650], [-1790, 2650]], count: 1500, kinds: ['cypress', 'broadleaf'], bare: [PARK], clear: GREAT.map(({ x, z, dome }) => [x, z, dome * 1.4]) },
    // round the mosques and in the burial grounds beside them nothing but cypresses
    ...[[-640, 1210], [-1010, 1010], [-250, 1480], [130, 1330], [-560, 940], [-1120, 760], [300, 1560], [-60, 1690]].map(([x, z]) => ({
      points: [[x - 45, z - 34], [x + 38, z - 42], [x + 48, z + 30], [x - 30, z + 44]], count: 46, kinds: ['cypress'],
    })),
    { points: PARK, count: 1700, kinds: ['cypress', 'broadleaf'], bare: [[[765, 1310], [818, 1366], [840, 1500], [818, 1634], [765, 1690], [712, 1634], [690, 1500], [712, 1366]]] },
  ],
});

/** Who carries between the landing stages and the gates. */
export const PORTERS = Object.freeze([
  'porter',
  'young porter',
  'porter of the harbour',
  'porter going back',
  'young porter',
  'porter',
  'porter going back',
]);
/** How many go one behind another from each stage. */
export const IN_A_FILE = 9;
/** Who goes along the quay from gate to gate: how many, in what, and between which points of its line most of them. */
export const PASSERS = Object.freeze({ count: 66, most: [12, 23], looks: ['porter', 'merchant', 'greek of the harbour', 'porter going back', 'townsman', 'frank', 'young porter', 'woman in the street', 'captain', 'boy', 'porter of the harbour', 'greek', 'water seller'] }); // prettier-ignore
/** What somebody has put down on the quay by hand, where one comes out of the harbour's gate: `[thing, x, z, the way it faces, its words]`. */
export const ON_THE_SHORE = Object.freeze([
  ['tollTable', 28, 411.6, 0],
  ['stool', 28, 410.8, 3.1],
  ['sack', 29.6, 411.8, 0],
  ['openSack', 26.4, 412, 0],
  ['bench', 15, 407.9, 0],
  ['bench', -46, 404.6, 0],
  ['ladder', -6.1, 413.7, 0.1],
  ['barrel', 23, 413.4, 0],
  ['keg', 23.6, 414.2, 0],
  ['choppingBlock', -11.3, 412.9, 0],
  ['ropeCoil', -12.9, 413.2, 0],
  ['barrel', 6.6, 413.6, 0],
  ['firewood', 22.8, 415.4, 0.6],
  ['netRack', 35.4, 420.4, 0.5],
  ['netRack', 38.9, 422.3, 0.6],
  ['netHeap', 33.6, 418.4, 1],
  ['netHeap', 36.6, 417.9, 0.2],
  ['basket', 34.7, 419.2, 0],
  ['basket', 35.2, 418.7, 0],
  ['netRack', -52, 413, 0.1],
  ['netHeap', -50.4, 411.6, 1],
  ['ladder', -69, 417.8, 0],
  ['barrel', -74.6, 418.6, 0],
]);
/** Who stands about each landing stage: metres to its right and out along it, which way they look from it, who they are and what they do. */
export const AT_A_STAGE = Object.freeze([
  { aside: -0.3, ahead: -1.6, faces: 0.4, look: 'greek of the harbour', does: 'wait' },
  { aside: -4.2, ahead: -5.4, faces: 1.2, look: 'merchant', does: 'talk' },
  { aside: -3.1, ahead: -5, faces: -1.9, look: 'captain', does: 'talk' },
  { aside: 4.6, ahead: -2.4, faces: -0.6, look: 'frank', does: 'wait' },
  { aside: 3.4, ahead: -6.4, faces: 2.6, look: 'greek of the harbour', does: 'talk' },
  { aside: 4.2, ahead: -7.3, faces: -0.5, look: 'armenian', does: 'talk' },
]);

const at = (does, rows) => rows.map(([x, z, rot, look]) => ({ x, z, rot, look, does }));
/** Who is at work there: the customs' man and those he taxes, the caulkers at the hulls, the fishermen at their nets, the old men on the bench. */
export const AT_WORK_THERE = Object.freeze([
  ...at('sit', [[28, 410.8, 0, 'customs man'], [14.6, 407.95, 0.1, 'greek of the harbour'], [15.4, 407.95, -0.2, 'townsman'], [-46.4, 404.65, 0, 'fisherman']]),
  ...at('talk', [[27.3, 413, 2.9, 'merchant'], [28.9, 413.1, -2.8, 'frank'], [24.6, 419.4, 0.8, 'captain'], [25.5, 420.2, -2.3, 'armenian']]),
  ...at('wait', [[30.4, 411.4, -0.5, 'janissary'], [19, 419, 1.2, 'young porter']]),
  ...at('caulk', [[-12.1, 413.9, 0, 'caulker'], [-8.9, 413.8, 0.1, 'caulker'], [-3.7, 414.1, -0.1, 'caulker'], [-65, 417.9, 0, 'caulker'], [-71.4, 418.2, 0, 'caulker']]),
  ...at('stir', [[21.4, 413.8, 0, 'porter going back'], [5, 414.4, 0, 'caulker'], [-76, 418.8, 0, 'caulker']]),
  ...at('mend', [[33.8, 417.7, 0.4, 'fisherman'], [36.8, 417.1, -0.3, 'fisherman'], [-50.6, 410.8, 0.2, 'fisherman'], [-52.2, 411.2, 0.6, 'greek of the harbour']]),
]); // prettier-ignore

/** The ships: `[kind, x, z, turn]` of those that lie at anchor or at the shore, and the courses of those under way. */
export const HARBOUR = Object.freeze({
  // prettier-ignore
  moored: [
    ['threeMaster', 120, 560, 1.9], ['threeMaster', 30, 610, 2.2], ['threeMaster', 250, 520, 1.7], ['lateenCoaster', -60, 500, 1.6],
    ['lateenCoaster', 60, 497, 1.4], ['lateenCoaster', -150, 520, 1.8], ['lateenCoaster', 190, 470, 1.5], ['warGalley', -330, 470, 0.4],
    ['warGalley', -352, 455, 0.4], ['warGalley', -374, 440, 0.4], ['lateenCoaster', -120, 860, 1.5], ['threeMaster', -40, 830, 1.2],
    ['lateenCoaster', 90, 880, 1.7], ['lateenCoaster', -330, 800, 1.6], ['rowingBoat', 10, 470, 0.4], ['rowingBoat', -30, 476, 1.1],
    ['lateenCoaster', -8.5, 417.4, 1.6, 'ashore'], ['lateenCoaster', -68, 421.4, 1.45, 'ashore'], // under repair
  ],
  // Galata's landing stages, from the west: how far to the east of the tower, how long and how wide, and what is unloaded there
  // prettier-ignore
  stages: [
    { x: -262, long: 13, wide: 2.4, goods: ['nets', 'baskets'] }, { x: -226, long: 20, wide: 4, goods: ['casks', 'sacks', 'jars'] }, { x: -164, long: 16, wide: 3, goods: ['wood'] }, { x: -108, long: 22, wide: 4.2, berth: { ship: 'lateenCoaster', side: 1 }, goods: ['bales', 'crates', 'casks'] },
    { x: -62, long: 14, wide: 2.6, goods: ['nets', 'baskets', 'jars'] }, { x: -24, long: 22, wide: 4.4, berth: { ship: 'lateenCoaster', side: -1 }, goods: ['sacks', 'bales', 'casks'] }, { x: 44, long: 15, wide: 2.8, goods: ['jars', 'sacks'] }, { x: 104, long: 24, wide: 4.6, berth: { ship: 'lateenCoaster', side: 1 }, goods: ['casks', 'crates', 'bales'] },
    { x: 152, long: 14, wide: 2.6, goods: ['wood', 'nets'] }, { x: 212, long: 18, wide: 3.6, goods: ['kegs', 'sacks', 'crates'] },
  ],
  // Boats and ships beside one another, their bows to the land: along the old city's shore, or Galata's; how far apart, and how far off the edge
  // prettier-ignore
  rows: [
    { ship: 'waterSkiff', span: [-960, 460], every: 9, off: 4 },
    { ship: 'rowingBoat', span: [-1300, 440], every: 17, off: 10 },
    { ship: 'lateenCoaster', span: [-700, 430], every: 34, off: 19 },
    { ship: 'threeMaster', span: [-260, 380], every: 92, off: 46 },
    { ship: 'waterSkiff', span: [-330, 300], every: 8, off: 4, isNorth: true },
    { ship: 'rowingBoat', span: [-340, 320], every: 19, off: 9, isNorth: true },
    { ship: 'lateenCoaster', span: [-200, 300], every: 31, off: 18, isNorth: true },
    { ship: 'threeMaster', span: [-120, 300], every: 84, off: 52, isNorth: true },
    { ship: 'rowingBoat', span: [-300, 240], every: 10, off: -4.2, isNorth: true, ashore: true, away: 0.25 }, // drawn up on the strand
    { ship: 'waterSkiff', span: [-290, 236], every: 27, off: -5, isNorth: true, ashore: true, away: 0.3 },
    { ship: 'warGalley', span: [-900, -420], every: 15, off: 24, isNorth: true }, // the arsenal's, laid up
  ],
  // prettier-ignore
  courses: [
    { ship: 'waterSkiff', speed: 1.1, line: [[-52, 436], [-6, 433], [26, 436], [62, 455], [84, 470], [40, 478], [-20, 462]], count: 7 }, // along the quay, from ship to stage
    { ship: 'rowingBoat', speed: 0.8, line: [[-140, 446], [-84, 446], [-40, 440], [10, 446], [30, 462], [-60, 474]], count: 5 },
    { ship: 'warGalley', speed: 2.4, line: [[-420, 560], [0, 690], [420, 640], [760, 700], [420, 760], [-40, 760], [-440, 640]], count: 2 },
    { ship: 'lateenCoaster', speed: 1.7, line: [[-260, 700], [180, 780], [640, 560], [900, 760], [300, 850], [-200, 790]], count: 3 },
    { ship: 'waterSkiff', speed: 1.3, line: [[-20, 480], [-60, 690], [-90, 790], [-40, 790], [0, 700], [20, 485]], count: 13 },
    { ship: 'waterSkiff', speed: 1.4, line: [[160, 470], [260, 680], [300, 860], [340, 850], [300, 660], [200, 465]], count: 12 },
    { ship: 'waterSkiff', speed: 1.2, line: [[-250, 500], [-300, 640], [-360, 790], [-320, 800], [-260, 640], [-210, 500]], count: 10 },
    { ship: 'waterSkiff', speed: 1.5, line: [[-420, 520], [-120, 610], [220, 590], [520, 540], [560, 640], [120, 700], [-300, 660]], count: 14 },
    { ship: 'rowingBoat', speed: 0.9, line: [[-300, 560], [-60, 570], [60, 640], [-120, 740], [-330, 700]], count: 7 },
    { ship: 'lateenCoaster', speed: 1.5, line: [[-900, 470], [-420, 590], [-40, 650], [420, 700], [820, 640], [400, 610], [-300, 540]], count: 5 },
  ],
});

/** From where it is seen: `[x, up, z]`, metres over the ground there. The first is where the page opens. */
export const VIEWS = Object.freeze([
  { name: 'hill', eye: [-70, 46, -124], look: [24, 25, 90], hour: 16.7, fov: 46, fly: true },
  { name: 'gate', eye: [-23, 1.7, -55], look: [-1, 13, -14], hour: 7.4, fov: 58 },
  { name: 'yard', eye: [-14, 1.7, 15], look: [14, 8, -2], hour: 16.4, fov: 62 },
  { name: 'lane', eye: [3.6, 1.7, 92.8], look: [4, 11, 0], hour: 13.6, fov: 56 },
  { name: 'steps', eye: [63.4, 2, 16], look: [62, -8, 200], hour: 8.4, fov: 50 },
  { name: 'crown', eye: [-5, 46, 9], look: [-190, 34, 520], hour: 17.2, fov: 56, fly: true },
  { name: 'horn', eye: [-60, 16, 610], look: [20, 42, 60], hour: 16.9, fov: 44, fly: true },
]);

/** What has a name, for the map and for whoever looks at it. */
export const PLACES = Object.freeze([
  { name: 'The tower of Galata', x: 3.6, z: -0.5, h: 67, reach: 10, desc: 'Built by the Genoese in 1348. The earthquake of 1509 threw down its head, and it was raised again. Captives are held in it now.' },
  { name: 'The great gate of the tower', x: -9, z: -26, h: 9, reach: 6, desc: 'It opens after the dawn prayer and shuts at dark. Outside there are only graves and gardens.' },
  { name: 'The small gate of the tower', x: 47, z: 2.6, h: 8, reach: 5, desc: 'The stepped street begins behind it and does not stop before the harbour.' },
  { name: 'The ditch', x: -28, z: -38, reach: 8, desc: 'Fifteen metres broad and dry. No water would stand on this hill.' },
  { name: 'The graves', x: -10, z: -100, reach: 34, desc: 'Nobody has put a fence about them. Sheep keep the grass down.' },
  { name: 'The stepped street', x: 63, z: 70, reach: 6, desc: 'Porters climb it from the harbour with everything the hill eats.' },
  { name: 'The Golden Horn', x: 20, z: 620, h: 14, far: 1500, desc: 'There is no bridge over it. One crosses in a skiff, for a small coin.' },
].map(Object.freeze)); // prettier-ignore
