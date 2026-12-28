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

/** The unfenced burial ground before the ditch, among cypresses, and the track through it to the north. */
export const GRAVES = Object.freeze({
  // prettier-ignore
  points: [[-100, -138], [-54, -84], [-20, -58], [14, -56], [40, -72], [52, -118], [10, -150], [-50, -160]],
  count: 230,
  facing: 0.55,
});
/** Houses of prayer, `[x, z, the way their doors look]` with the words of a domed hall, or of a `gabled` one. The little one by the tower is a guess; the others are known. */
export const HALLS = Object.freeze([
  { name: 'The mosque on the steps', at: [40, 48, -1.2], wide: 8.5, porch: 3, tower: 16, wall: 0xb8ac98 },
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
  { name: 'The mosque of the governor', at: [118, 236, 2.4], wide: 13, high: 7, porch: 5, tower: 24, wall: 0xc4b9a6 },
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
  ['stall', 17, 9, -1.9], ['stall', 19.5, 4.4, -1.7], ['basket', 15.4, 10.6, 0], ['openSack', 17.6, 11.2, 0.4], ['openSack', 18.2, 11.6, 1.2], ['jars', 20.4, 6.8, -1.2],
  ['barrel', -13.4, -16.4, 0], ['barrel', -12.6, -16.9, 0], ['crate', -14.4, -15.7, 0.3], ['bench', -10.6, -14.6, 0.6], ['brazier', -13.2, -13.4, 0],
  ['woodpile', -21, 9, 1.4], ['choppingBlock', -19.4, 10.6, 0], ['ladder', -20.6, 0.4, 1.4], ['strawBale', -17, -11, 0.5], ['strawBale', -17.6, -9.9, 0.7],
  ['bundle', -16.2, 3.2, 0.2], ['bundle', -15.6, 4, 1.1], ['ropeCoil', 9, 18.6, 0], ['ropeCoil', 9.8, 18.9, 0], ['netHeap', 10.8, 19.4, 0.4], ['amphora', 21.6, 14.4, 0], ['amphora', 21.9, 14.9, 0],
  ['clothesline', 26, 8, 0.4], ['well', -4, 21, 0], ['trough', -15, -52, 0.4], ['handledCrate', 13.2, 16.6, 0.5], ['rubble', 32, 3, 0], ['brokenWall', 30, 8, 0.9],
]); // prettier-ignore

/** The goats that graze among the graves. */
export const GOATS = Object.freeze({ x: -34, z: -92, radius: 16, count: 11 });
/** Birds: what they are, how many, about which point `[x, over the sea, z]`, how far round, how deep, at how many metres a second. */
export const FLOCKS = Object.freeze([
  { kind: 'pigeon', count: 22, at: [4, 88, -4], reach: 26, deep: 9, pace: 9 },
  { kind: 'gull', count: 12, at: [40, 58, 90], reach: 70, deep: 16, pace: 8 },
  { kind: 'gull', count: 16, at: [30, 22, 540], reach: 110, deep: 14, pace: 8 },
]);

/** Trodden ways outside the wall. */
export const TRACKS = Object.freeze([
  // prettier-ignore
  { name: 'The track to the hills', line: [[-8, -27], [-14, -45], [-6, -70], [4, -104], [2, -150], [18, -210], [26, -330]], width: 2.6 },
  { name: 'The way round the ditch', line: [[-14, -45], [-44, -72], [-84, -118], [-150, -160]], width: 1.6 }, // prettier-ignore
  { name: 'The way to the small gate', line: [[47, 2], [52, -22], [30, -52], [-6, -70]], width: 1.7 }, // prettier-ignore
]);

const NOT_YET = /Fırçacı|Serdar|Hendek|Hendeği|Galip Dede|Şahkapısı|Meşrutiyet|Belediye|Kamondo/, // the ditch, the graves and all beyond, and what was cut through later
  MOST = 4.2; // metres: no lane of the old town was broader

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
  })),
  ...GUESSED,
]);

/** The old city over the water: its great mosques `[x, z, breadth, the height of its walls and of its towers]`, which stood by 1580, and rows of its houses. */
export const OLD_CITY = Object.freeze({
  // prettier-ignore
  mosques: [[-869, 1043, 46, 26, 62], [-458, 883, 22, 13, 32], [-747, 1704, 40, 22, 52], [-1435, 1305, 38, 22, 54], [489, 1901, 62, 34, 58], [-2050, 653, 46, 24, 56], [-165, 2542, 26, 14, 34]],
  // prettier-ignore
  rows: [[-1000, 720, 1040, 960], [-900, 800, 960, 1040], [-860, 900, 1000, 1130], [-900, 1130, 900, 1240], [-1000, 1230, 760, 1350], [-1100, 1350, 700, 1470], [-1200, 1470, 600, 1600], [-1300, 1600, 600, 1730]],
});

/** The ships: `[kind, x, z, turn]` of those that lie at anchor or at the shore, and the courses of those under way. */
export const HARBOUR = Object.freeze({
  // prettier-ignore
  moored: [
    ['threeMaster', 120, 560, 1.9], ['threeMaster', 30, 610, 2.2], ['threeMaster', 250, 520, 1.7], ['lateenCoaster', -60, 500, 1.6],
    ['lateenCoaster', 60, 497, 1.4], ['lateenCoaster', -150, 520, 1.8], ['lateenCoaster', 190, 470, 1.5], ['warGalley', -330, 470, 0.4],
    ['warGalley', -352, 455, 0.4], ['warGalley', -374, 440, 0.4], ['lateenCoaster', -120, 860, 1.5], ['threeMaster', -40, 830, 1.2],
    ['lateenCoaster', 90, 880, 1.7], ['lateenCoaster', -330, 800, 1.6], ['rowingBoat', 10, 470, 0.4], ['rowingBoat', -30, 476, 1.1],
  ],
  // prettier-ignore
  courses: [
    { ship: 'warGalley', speed: 2.4, line: [[-420, 560], [0, 690], [420, 640], [760, 700], [420, 760], [-40, 760], [-440, 640]], count: 2 },
    { ship: 'lateenCoaster', speed: 1.7, line: [[-260, 700], [180, 780], [640, 560], [900, 760], [300, 850], [-200, 790]], count: 3 },
    { ship: 'waterSkiff', speed: 1.3, line: [[-20, 480], [-60, 690], [-90, 880], [-40, 890], [0, 700], [20, 485]], count: 7 },
    { ship: 'waterSkiff', speed: 1.4, line: [[160, 470], [260, 680], [300, 860], [340, 850], [300, 660], [200, 465]], count: 6 },
    { ship: 'waterSkiff', speed: 1.2, line: [[-250, 500], [-300, 640], [-360, 790], [-320, 800], [-260, 640], [-210, 500]], count: 5 },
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
