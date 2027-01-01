/**
 * The signs of the campus that stand where a photograph shows them, with the words they bear: boards that show the way, names of car parks and streets, notices. What no photograph lets one
 * read is left out. What each looks like is the engine's (`road-signs.js`).
 * @module
 */
import { signFace } from 'roamwright/geometry/towns/road-signs.js';
import { farFromWay } from 'roamwright/geometry/towns/stands-right.js';
import { roomNear } from 'roamwright/geometry/towns/way-places.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { LIBRARY_STONE } from './green/layout.js';
import { POINTS } from './data/map.js';
import { QUARTER_SIGNS } from './lojmans/street-things.js';
import { HUMPS, roadAt, wayAt } from './road-looks.js';

const OF_ROADS = new Set(['roadSign', 'streetPlate']),
  BEHIND = 1.25, // metres behind the edge of a way at most that a road sign stands, but for one beyond a rail
  LIGHT = 0x3b6fc4, // the newer boards by the lodgings
  RED = 0xb23232,
  EMERGENCY = ['ACİL BİR DURUMDA', 'IN CASE OF AN', 'EMERGENCY', '0 312 290 6666'];

// Both ends of the marked stretch show which side of the post each rule applies to (south-middle/53, 117, 124).
const PARK_BLUE = 0x516fc9,
  PANEL = { wide: 0.6, colour: 0xf3f2ea },
  PARKING_LIMIT = {
    kind: 'roadSign',
    up: 3.85,
    scale: 0.64,
    drawing: [
      signFace('parking', {
        size: 0.34,
        ground: PARK_BLUE,
        panel: PANEL,
        plateArrow: 'right',
        plateColour: PANEL.colour,
        plateInk: PARK_BLUE,
      }),
      signFace('noParking', {
        size: 0.17,
        panel: PANEL,
        plate: ['PARK', 'YAPILMAZ'],
        plateArrow: 'left',
        plateColour: PANEL.colour,
        plateInk: RED,
      }),
    ],
  },
  WHEELCHAIR = { kind: 'roadSign', face: 'wheelchair', up: 1.75 };

const NAMELESS = { inBed: true, kind: 'nameBoard', wide: 2, up: 0.95, post: 0.04, thick: 0.03, size: 0.14, colour: 0x3a5cb4, lines: [] };

/** Each stands `at` a place, metres, or as near by as there is room, and looks to where it was photographed from. */
const KNOWN = [
  { at: [-192.5,149.4], from: [-198,138], kind: 'roadSign', face: 'children', up: 2.1 },
  // Behind the rail, facing the roundabout (south-middle/118).
  { at: [-124.7,312.8], from: [-173,353], behind: 1.5, kind: 'roadSign', face: 'parking', up: 2.05 }, // beyond the guard rail (south-middle/118)
  { at: [-189.8,169.2], from: [-193,190], kind: 'roadSign', face: 'parking', up: 2.05 },
  { at: [-181.5,218], from: [-186,210], isPaved: true, kind: 'roadSign', face: 'parking', up: 2.05 },
  // on the island of the drive that runs under the rectorate's bridge
  { at: [106.5, -237], from: [111, -251], kind: 'wayBoard', rows: ['Rektörlük', 'Mühendislik Fakültesi', 'Radyo Bilkent'].map(text => ({ text })) },
  { at: [109.6, -247.5], from: [111, -251], kind: 'roadSign', face: 'aheadOrRight', colour: 0x2b3036, up: 1.9 },
  // where the road from the gate comes to the wood
  {
    ...{ at: [-37.5, -486], from: [-31, -500], kind: 'wayBoard', wide: 1.75, each: 0.225, foot: 0.45 },
    rows: [
      ...[{ text: 'Rektörlük', arrow: 'left' }, { text: 'Mühendislik Fakültesi', arrow: 'left' }, { text: 'Kütüphane', arrow: 'ahead' }, { text: 'Fakülteler', arrow: 'ahead' }],
      ...['Öğrenci Dekanlığı', 'Öğrenci Konseyi Lokali', 'Lojmanlar', 'Yurtlar (14 ve 15. Bloklar)', 'UNICEF Milli Komitesi Merkezi'].map(text => ({ text, arrow: 'left' })),
      { text: 'Ahmed Adnan Saygun Müzik', more: 'Araştırma ve Eğitim Mrk.', arrow: 'left' },
      { text: 'METEKSAN MARKET', arrow: 'left', colour: 0x2f6f5a },
    ],
  },
  { at: [104.4, -308.1], from: [115, -312], kind: 'roadSign', face: 'parking', scale: 0.72, up: 2.65 }, // north/120
  { at: [154.65, -432.15], from: [148, -431], kind: 'roadSign', face: 'hump', plate: 'HIZ KASİSİ', colour: 0x343435, up: 1.88 }, // north/81
  { at: [-34, -492], from: [-28, -505], kind: 'roadSign', face: 'hump' },
  { at: [-38.5, -482], from: [-31, -500], kind: 'roadSign', face: 'sideRoad' },
  { at: [94.5, -541], from: [92, -532], kind: 'wayBoard', wide: 1.7, each: 0.17, foot: 0.45, colour: LIGHT, rows: [{ text: 'Lojmanlar' }, { text: 'Lojmanlar (6-11 Bloklar)', arrow: 'left' }] },
  { at: [89.5, -538.5], from: [92, -532], kind: 'roadSign', face: 'parking', plateArrow: 'left', plateColour: 0xb9b8b2, plateInk: 0x1d1e20, up: 1.9 },
  { at: [88.6, -539], from: [92, -532], kind: 'wordPanel', posts: 1, wide: 0.62, foot: 0.95, rim: RED, ink: RED, lines: [{ text: 'LOJMAN' }, { text: 'SAKİNLERİNE AİT' }, { text: 'PARK YERİDİR' }] },
  { at: [119, 102], from: [130, 111], kind: 'wayBoard', wide: 1.8, each: 0.19, foot: 0.5, rows: [{ text: 'Öğrenci Sağlık Merkezi', more: 'Acil Girişi' }, { text: ' ' }] },
  { at: [-10.7, 83.7], from: [-10, 95], kind: 'wayBoard', wide: 1.7, each: 0.19, foot: 0.55, rows: [{ text: 'Öğrenci Sağlık Merkezi', arrow: 'right' }] }, // north of the plane (south-middle/18)
  { at: [-11.6, 84], from: [-14.5, 70], inBed: true, kind: 'nameBoard', wide: 2.3, up: 2.1, post: 0.055, thick: 0.16, size: 0.24, colour: 0xf0ead6, ink: 0xb3262a, lines: ['SAĞLIK MERKEZİ', 'HEALTH CENTER'] }, // lit from within, on two black posts (south-middle/18, 132)
  { ...LIBRARY_STONE, inBed: true, kind: 'nameStone', text: 'KÜTÜPHANE', under: 'LIBRARY', colour: 0x896b70, ink: 0xffefcd, rim: 0xe2d2bc },
  { at: [-176.5, 213], from: [-187, 208], kind: 'lotBoard', name: 'SL2', over: 'OTOPARK / LOT', words: EMERGENCY },
  { at: [96, -367], from: [85, -372], kind: 'lotBoard', name: 'U2', over: 'OTOPARK / LOT', words: EMERGENCY },
  { at: [93.4, -368.6], from: [85, -372], kind: 'streetPlate', text: '1609. SOKAK', under: 'ÜNİVERSİTELER MAH.' },
  { at: [92, -366.4], from: [85, -372], kind: 'roadSign', face: 'stop', text: 'DUR', up: 2.1 },
  { at: [105, 326], from: [118, 317], ...PARKING_LIMIT },
  { at: [-30.4, 409.6], from: [-30, 416], ...PARKING_LIMIT }, // behind the green railing, in front of the privet
  { at: [109.55, 147.9], from: [113.1, 147.9], ...WHEELCHAIR, colour: 0x272832 }, // south-middle/110
  { at: [110.6, -336.5], from: [112, -340], ...WHEELCHAIR, inBed: true }, // north/36, across the flowers from the restriction in north/25
  { at: [98, -204.6], from: [104, -210], ...WHEELCHAIR, colour: 0x272832 }, // north/115, the far side of the entrance drive
  { at: [200.6, -342.3], from: [203.4, -334], kind: 'roadSign', face: ['hump', 'right'], up: 2.1, inBed: true },
  { at: [198.5, -342.1], from: [203.4, -334], kind: 'roadSign', face: 'assembly', up: 2.3, inBed: true },
  { at: [-163, 207], from: [-187, 208], kind: 'roadSign', face: 'assembly', up: 2.3 },
  // on the right of who comes down to the market (north/83)
  { at: [157.5, -419.5], from: [141, -436], kind: 'roadSign', face: 'noParking', up: 1.7, colour: 0x2b3036 },
  { at: [139, 158], from: [150, 158], kind: 'roadSign', face: 'giveWay', isPaved: true },
  { at: [108, -128], from: [103, -132], kind: 'roadSign', face: 'noEntry' },
  { at: [112.4, -331], from: [116, -323], kind: 'roadSign', face: 'noParking', up: 2.1, inBed: true }, // at the nose of the bed before EE (north/25)
  // on the islands by the circle inside the eastern gate; what the blue boards say no picture lets one read (road/28, 30)
  { at: [1345.2, -23.2], from: [1338, -21], ...NAMELESS },
  { at: [1346.1, -20.6], from: [1336, -21], kind: 'roadSign', face: 'giveWay', up: 2.2 },
  { at: [1332.5, -33.5], from: [1364, -22], ...NAMELESS },
  ...QUARTER_SIGNS,
]; // prettier-ignore

const facing = ([x, z], [tx, tz]) => {
  const long = Math.hypot(tx - x, tz - z) || 1;
  return { ax: (tz - z) / long, az: -(tx - x) / long };
};

/**
 * The signs, with those that follow from what is marked on the roads: a warning before each hump, a blue square at each crossing, soft posts between the lanes of the western road.
 *
 * @param {object} o
 * @param {(x: number, z: number) => boolean} o.isFree Whether a thing may stand there: on grass or earth, outside every house.
 * @param {(x: number, z: number) => boolean} o.isOnRoad Whether cars drive there.
 * @param {(x: number, z: number) => boolean} o.isWay Whether that is road, car park or walk: every road sign stands behind the edge of one.
 * @param {object[]} o.crossings Where people cross the roads, as `roadAt` gives a place.
 * @returns {object[]} Rows for `buildFitting`, without `y`.
 */
export function campusSigns({ isFree, isOnRoad, isWay, crossings }) {
  const isDry = (x, z) => [-0.4, 0, 0.4].every(d => !isOnRoad(x + d, z) && !isOnRoad(x, z + d)),
    isRoom = isPaved => (x, z) => isDry(x, z) && (isPaved || isFree(x, z)),
    beside = (x, z, way, row) => {
      // on the right of who comes along `way`, and looking at them
      const here = roadAt(x, z, 14),
        out = [-way[1], way[0]],
        spot = here && roomNear([here.x + out[0] * (here.half + 1), here.z + out[1] * (here.half + 1)], isRoom(false), 3);
      return spot
        ? [{ pick: 0.4, kind: 'roadSign', ...row, x: spot[0], z: spot[1], ...facing(spot, [spot[0] - way[0], spot[1] - way[1]]) }]
        : [];
    };
  return [
    ...KNOWN.flatMap(({ at, from, isPaved = false, inBed = false, behind = BEHIND, ...row }) => {
      const isStood = isRoom(isPaved || inBed),
        spot = roomNear(at, (x, z) => isStood(x, z) && (!OF_ROADS.has(row.kind) || farFromWay([x, z], isWay, behind) <= behind));
      return spot ? [{ pick: 0.4, ...row, x: spot[0], z: spot[1], ...facing(spot, from) }] : [];
    }),
    ...Object.values(HUMPS).flatMap(places =>
      readMapLine(places).flatMap(([x, z]) => {
        const here = wayAt(x, z, 5);
        return here ? beside(here.x - here.way[0] * 9, here.z - here.way[1] * 9, here.way, { face: 'hump', plate: 'HIZ KASİSİ' }) : [];
      }),
    ),
    ...crossings.flatMap(({ x, z, way: [ux, uz], road }) => [
      ...beside(x - ux * 2.6, z - uz * 2.6, [ux, uz], { face: 'crossing' }),
      ...(road.isOneWay ? [] : beside(x + ux * 2.6, z + uz * 2.6, [-ux, -uz], { face: 'crossing' })),
    ]),
    // where two lanes come to a crossing one way, a yellow post stands between them on the line
    ...crossings
      .filter(({ road, x }) => road.isOneWay && road.width > 6 && x < 0)
      .map(({ x, z, way: [ux, uz] }) => ({
        kind: 'softPost',
        head: true,
        colour: 0xd8c22e,
        pick: 0.4,
        x: x - ux * 3.6,
        z: z - uz * 3.6,
        ax: -uz,
        az: ux,
      })),
  ];
}

/** The stops of the map that the campus's own shuttle does not call at (`stops.js`), `x,z`. */
export const OTHER_STOPS = readMapLine(POINTS.stops).filter(
  ([x, z]) => z > 100 && (x > 130 || (x < -60 && z > 380)) && !(x < -226 && z > 395),
);
