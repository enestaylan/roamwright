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
/** Trodden ways outside the wall. */
export const TRACKS = Object.freeze([
  // prettier-ignore
  { name: 'The track to the hills', line: [[-8, -27], [-14, -45], [-6, -70], [4, -104], [2, -150], [18, -210], [26, -330]], width: 2.6 },
  { name: 'The way round the ditch', line: [[-14, -45], [-44, -72], [-84, -118], [-150, -160]], width: 1.6 }, // prettier-ignore
  { name: 'The way to the small gate', line: [[47, 2], [52, -22], [30, -52], [-6, -70]], width: 1.7 }, // prettier-ignore
]);

const NOT_YET = /Fırçacı|Serdar|Hendek|Hendeği|Galip Dede|Şahkapısı|Meşrutiyet|Belediye|Kamondo/, // the ditch, the graves and all beyond, and what was cut through later
  MOST = 4.2; // metres: no lane of the old town was broader

/** Its lanes: the streets of today that may be as old, as narrow as they were. */
export const LANES = Object.freeze(
  STREETS.filter(street => !NOT_YET.test(street.name ?? 'Hendek')).map(({ name: called, width, line }) => ({
    name: called,
    width: Math.min(MOST, width * 0.6),
    line: readMapLine(line),
  })),
);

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
  { name: 'hill', eye: [-78, 46, -122], look: [22, 21, 44], hour: 6.9, fov: 46, fly: true },
  { name: 'gate', eye: [-23, 1.7, -55], look: [-1, 13, -14], hour: 7.4, fov: 58 },
  { name: 'yard', eye: [-22, 1.7, 14], look: [2, 9, -4], hour: 8.2, fov: 62 },
  { name: 'lane', eye: [21, 1.7, 55], look: [12, 14, 8], hour: 16.8, fov: 58 },
  { name: 'steps', eye: [60, 3.2, 14], look: [63, -14, 210], hour: 17.4, fov: 52 },
  { name: 'crown', eye: [-5, 46, -6], look: [-120, -6, 260], hour: 18.1, fov: 56, fly: true },
  { name: 'horn', eye: [40, 14, 640], look: [10, 34, 60], hour: 17.8, fov: 40, fly: true },
]);

/** What has a name, for the map and for whoever looks at it. */
export const PLACES = Object.freeze([
  { name: 'The tower of Galata', x: 3.6, z: -0.5, reach: 10, desc: 'Built by the Genoese in 1348. The earthquake of 1509 threw down its head, and it was raised again. Captives are held in it now.' },
  { name: 'The great gate of the tower', x: -9, z: -26, reach: 6, desc: 'It opens after the dawn prayer and shuts at dark. Outside there are only graves and gardens.' },
  { name: 'The small gate of the tower', x: 47, z: 2.6, reach: 5, desc: 'The stepped street begins behind it and does not stop before the harbour.' },
  { name: 'The ditch', x: -28, z: -38, reach: 8, desc: 'Fifteen metres broad and dry. No water would stand on this hill.' },
  { name: 'The graves', x: -10, z: -100, reach: 34, desc: 'Nobody has put a fence about them. Sheep keep the grass down.' },
  { name: 'The stepped street', x: 63, z: 70, reach: 6, desc: 'Porters climb it from the harbour with everything the hill eats.' },
  { name: 'The Golden Horn', x: 20, z: 620, desc: 'There is no bridge over it. One crosses in a skiff, for a small coin.' },
].map(Object.freeze)); // prettier-ignore
