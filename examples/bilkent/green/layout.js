/**
 * Where everything lies on the plaza south of the library, on the green beside it and on the place between the rectorate, the library and Marmara: outlines and lines in metres, as the
 * place has been since the road there was taken away (satellite and photographs of 2022 to 2026).
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

/** The plaza's own axis: radians by which its long side is turned from the east to the south. */
export const TILT = 0.073;

const outline = readMapLine,
  // a bed that lies along the axis: its corner of least x and z, how long it is and how deep
  along = (x, z, long, deep, tilt = TILT) => {
    const slope = Math.tan(tilt);
    return [[x, z], [x + long, z + long * slope], [x + long - deep * slope, z + long * slope + deep], [x - deep * slope, z + deep]]; // prettier-ignore
  };

/** The planks: from the west road to the crossing in the east, and north along the west road. */
export const PLAZA = outline(
  '-0.8,-116 5.4,-116 5.2,-100.2 22.6,-100.2 27,-101.5 34.5,-104.5 45.4,-103.4 48.6,-97.4 49.2,-80.9 64,-79.8 104.9,-76.7 105.9,-75.6 127.6,-73.5 127.2,-68 124.7,-68 124.2,-60.2 104,-61.6 79.2,-64 56.4,-65.4 30,-67.2 26.4,-64.6 20.9,-66.4 20.6,-56 -0.9,-54.6 -1.1,-70.8 -12,-71.4 -15.8,-73.2 -9.6,-77 -4.9,-91.3 -3.9,-98.9',
);

/** The way up to the library's door, a third of it bars of basalt and white stone. */
export const APPROACH = outline('22.6,-100.2 27.4,-101.6 28.6,-97.6 28,-91 26.6,-79.9 17,-80.6 18.6,-86 20.8,-92.6');

/** The ramp to the library's bridge, between pale cheeks. */
export const RAMP = { line: [[44.2, -101], [34.6, -79]], width: 1.6 }; // prettier-ignore

/** The library marker in the west lavender strip, read from the striped walk (north/15). */
export const LIBRARY_STONE = { at: [19.55, -96.9], from: [24, -82], wide: 1.92, high: 0.94, deep: 0.4 };

/** Rows of shrubs on both sides of that way, `by` what is planted there (`PLANTED`). */
export const STRIPS = [
  { by: 'dark', points: along(4.9, -99.2, 10.6, 3, 0.03) },
  { by: 'mixed', points: along(7.9, -94.8, 9.4, 2.9, 0.03) },
  { by: 'dark', points: along(5.6, -90.9, 12.6, 3, 0.03) },
  { by: 'mixed', points: along(7.3, -86.8, 9.4, 2.8, 0.03) },
  { by: 'lavender', points: outline('17.6,-99.4 21.8,-99.4 20,-93.2 18.4,-93.4') },
  { by: 'dark', points: outline('30.4,-98.6 41.2,-98 39.6,-94.4 30,-95.4') },
  { by: 'mixed', points: outline('29.8,-93.8 38.9,-92.8 37.3,-89.2 29.4,-90.2') },
  { by: 'lavender', points: outline('29.2,-88.6 36.7,-87.8 35.1,-84.1 28.6,-84.9') },
  { by: 'dark', points: outline('28.4,-83.3 34.6,-82.7 33.5,-79.9 28,-80.4') },
  { by: 'dark', points: outline('42.6,-93.6 48.3,-93.2 48.3,-89.9 41.2,-90.4') },
  { by: 'mixed', points: outline('40.5,-88.8 48.4,-88.2 48.5,-84.9 39.1,-85.6') },
  { by: 'dark', points: outline('38.4,-84 48.6,-83.2 48.6,-80.6 37.3,-81.4') },
];

/** A bench round a long tub of shrubs, and a bed under three dark trees. */
export const TUB = along(7.5, -74.8, 7.8, 2.8),
  GROVE = along(31, -74.6, 14.4, 4.6);

/** Between the planks and the trees on the slope in the south: a low wall, and shrubs behind it. */
export const SLOPE_BED = outline('32,-66.8 56.4,-65.2 79.2,-63.8 100.4,-61.8 100.2,-59.2 94,-59.6 37.6,-59.4 33.4,-60.6');

/** Lawns a hand lower than the planks, and the benches on their rims: `[x, z]` of a bench's middle and its length. */
export const SUNK = [
  { points: along(51, -73.5, 15, 4.6), benches: [[62.4, -72.9, 4.6]] }, // prettier-ignore
  { points: along(69.7, -73.2, 14.8, 5.2), benches: [[75.2, -73, 4.4], [80.6, -67.2, 4.6]] }, // prettier-ignore
  { points: along(88.3, -71.8, 15, 4.9), benches: [[96.6, -71.4, 6.2], [90.6, -66.5, 4.4], [100.2, -65.8, 3.8]] }, // prettier-ignore
];

/** Where 1609. Sokak goes over the plaza at its height: the table's outline, and the slopes up to it, each from the road to its rim. */
export const TABLE = outline('104.8,-76.4 117.4,-75.4 116.8,-61.8 105,-62.4'),
  TABLE_SLOPES = [
    { from: [109.4, -78.2], to: [109.2, -76.1], width: 9.4 },
    { from: [110.4, -60.2], to: [110.6, -62.1], width: 9.6 },
  ];

/** Trees that stand in the planks past the crossing. */
export const PITS = [[121.6, -71.6], [118.9, -69.6], [122.4, -68.2], [121.8, -64.6], [119.6, -63.4]]; // prettier-ignore

/** The green east of the library, with a walk of slabs along the wall between flowers, and one of concrete to 1609. Sokak. */
export const GREEN = outline('49.2,-97.6 72.8,-88.6 97.6,-131 101,-131 103,-111 105,-94 105.4,-76 64,-79.1 49.5,-80.2'),
  SLAB_WALK = { line: [[45.8, -97], [49.6, -95], [60, -88.4], [70, -81.6], [71.4, -78.6]], width: 1.8 }, // prettier-ignore
  CONCRETE_WALK = { line: [[70.6, -80.6], [80, -92], [90, -103.6], [97.4, -112.4], [103.2, -121]], width: 2.1 }; // prettier-ignore

/** The eye in the middle of the place between the three houses, from which its paler bands ring out. */
export const EYE = { from: [75.4, -189], to: [112.5, -189], left: 11, right: 6.6 };

/** All that is paved round it: the way north to the rectorate's porch, the walk before Marmara, the broad bend in the south. */
export const PLACE = outline(
  '85,-213 88,-222.4 92.3,-221.2 91.9,-217.6 91.7,-212 91.8,-199.4 100,-199 106.8,-203.2 117.4,-203.2 117.6,-199.2 117.1,-188.8 114.2,-145.4 111.6,-141.2 104,-142.6 89,-150.6 77,-158.6 69,-165.2 71,-171.5 74.6,-178 73.4,-185 76,-191.5 85.6,-199',
);

/** The way north to the porch falls evenly, `[z, y]` at its two ends (north/136). */
export const WAY_NORTH = {
  points: outline('85,-201 91.8,-201 91.7,-212 91.9,-217.6 92,-219 87,-219 85,-213'),
  foot: [[-201, -8.07], [-205, -8.38], [-213, -9.18], [-215, -9.23]], // prettier-ignore
};

/** The walk along Marmara's west wall: how high it lies at the wall, `[z, y]` from its main door to its north end, and how much it climbs to the west, metres to a metre. */
export const WALL_WALK = {
  points: outline('113.4,-149.6 102,-150.8 101,-178 101.6,-199.6 117.4,-199.4 117.1,-188.9 114.3,-150'),
  foot: [[-150, -7.42], [-182, -8.2], [-187.5, -8.22], [-200, -8.72]], // prettier-ignore
  climb: 0.07,
};

/** The lawns in it, and the beds under the trees on both sides of the way north. */
export const LAWNS_THERE = [
    '91.1,-182.3 104.2,-183.7 107.2,-171.6 98,-171 90.2,-170.4',
    '89.3,-169.4 97,-169 106,-169.4 106.6,-160.8 96.4,-160 82,-162 84,-166.8',
    '80.9,-184 84,-183.8 80.6,-173 79,-164.6 75.4,-163.2 72.6,-165.6 76,-173.2 78.7,-177',
    '90.6,-155.4 105.8,-156.2 106.2,-153.8 92.4,-152.5',
  ].map(outline),
  BEDS_THERE = [
    '75.6,-192.4 76.4,-204 84.8,-216.4 84.8,-199.8 80,-196.4',
    '91.8,-200.2 92.4,-207.6 97.6,-205 104.4,-203.2 108.4,-199.2 101.6,-198',
  ].map(outline);

/** The dark red hedge between the bend and the library's low wing, clear of the turn at the head of the steps. */
export const RED_HEDGE = { line: outline('70.8,-157.4 80,-151.2 91,-145.6 102.5,-141.22'), width: 1.7 };

/** A low clipped hedge in a frame of pale concrete, on the slabs before Marmara. */
export const WEDGES = ['108.3,-173.8 109.5,-173.6 109.3,-169 108.3,-169', '109.6,-158.6 110.8,-158.4 110.5,-154 109.5,-154'].map(outline);

/** The tables between the lawns: under each parasol one, and the cubes of concrete to sit on along the grass. */
export const TABLES = outline('86.2,-181 88.6,-177.6 85.6,-176.8 87.8,-173.6 84.6,-172.6 86.9,-169.8 83.4,-168.6 81.8,-165.4'),
  CUBES = outline('92.2,-181 92.9,-178.6 92.1,-176.4 92.3,-173.2 92.2,-172 85.4,-165.6 86.6,-165.2 82.4,-181.4 81.2,-177.8 80.6,-175.9');

/** Benches: `[x, z]` of the middle and how it is turned, radians, 0 for one along the x axis. */
export const SEATS = [
  [82.6, -196.4, 0.72],
  [98.2, -198, 0.12],
  [104, -196.2, -0.5],
  [79.4, -186.6, -0.42],
  [106.2, -188.4, -0.5], // prettier-ignore
  [108, -177, 1.5],
  [107.6, -165, 1.55],
  [85.6, -157.6, 0.3],
  [97.8, -157.8, 0],
  [75.2, -169.4, 1.15], // prettier-ignore
  [92.4, -209.6, 1.57],
  [85.35, -207.4, 1.57], // prettier-ignore
];
