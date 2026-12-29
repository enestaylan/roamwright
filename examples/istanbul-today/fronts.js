/**
 * The houses round the tower's square and along the streets that lead from it, each as it is known: how high, of what colour, with which
 * bays, balconies, awnings and roof. Their outlines are the map's (`outlines.js` says whose); all else was judged by eye, no picture was
 * traced. Heights in metres, colours sRGB.
 * @module
 */

const KEPT = [
  ['washing', 3],
  ['sunBoiler', 3],
  ['aerial', 3],
  ['mended', 4],
  ['pots', 2],
  ['seats', 2],
]; // on the flat roofs
/** How the years and who lives there show on the houses of the hill. */
export const WORN = Object.freeze({ neglect: 1.15, onRoof: KEPT, marks: { tags: 0.6, dishes: 0.09, washing: 0.16, vents: 0.16 } });

const plaster = (...colours) => [['render', colours]],
  flats = own => ({ like: 'apartment', ...WORN, ...own }),
  WHITE = [0xf0ede4],
  DARK_RED = [0x7a1f28],
  NAVY = [0x1e2a44];

// prettier-ignore
/** One row to a house: `outline` `x,z x,z ...`, and whatever of `MappedHouse` is known of it. */
export const FRONTS = Object.freeze([
  // west of the tower, across the lane: narrow, cream and grey, tall windows in stone, dark wood below
  { outline: '-18.3,18.9 -5.8,8.8 -7.9,2.6 -12.2,-2.9 -26.5,3.2', height: 22.5, age: 125, seed: 4,
    style: flats({ walls: plaster(0xcfc6b4), roof: 'mansard', fascias: [0x3a2a20], grounds: [['shop', 1]], extras: { balconies: 1, pilasters: 1 }, walling: { over: ['pediment', 'surround'], courses: 0.2, quoins: 0.5 } }) },
  // the curve in the south-west: peach over a dark stone storey of tall doors
  { outline: '-15.5,16.7 -5.9,24.9 -4.2,20.6 -4.2,17.2 -5.2,9.7 -5.8,8.8', height: 18, age: 110, seed: 9,
    style: flats({ walls: plaster(0xe0b48c), roof: 'flat', grounds: [['home', 1]], extras: {}, walling: { over: ['lintel'], courses: 0.14 } }) },
  { outline: '-19.1,31.2 -15.7,34 -14,33.4 -9.8,30.7 -5.9,24.9 -15.5,16.7 -25.6,24.4 -24.2,26', height: 18, age: 110, seed: 10,
    style: flats({ walls: plaster(0xe0b48c), roof: 'hip', grounds: [['home', 1]], extras: { balconies: 1 }, walling: { over: ['lintel'], courses: 0.14 } }) },
  // pale mint with a shallow bay and an arcade under dark red awnings; its neighbour sand, with arched windows
  { outline: '-26.5,3.2 -11.9,-5.6 -17.5,-12.6 -20.6,-16 -33.4,-6.6', height: 21, age: 120, seed: 21,
    style: flats({ walls: plaster(0xc9d6c6), frames: WHITE, awnings: DARK_RED, roof: 'flat', grounds: [['shop', 1]], extras: { oriels: 1, balconies: 1, awnings: 1 }, bays: { windows: [2, 1], at: 'middle', depth: 0.5, foot: 'moulding' } }) },
  { outline: '-20.6,-16 -28.4,-24.9 -40.2,-15.7 -33.4,-6.6', height: 21, age: 120, seed: 33,
    style: flats({ walls: plaster(0xc8b48c), roof: 'hip', grounds: [['shop', 1]], extras: { balconies: 1 }, walling: { arch: 1, over: ['surround'], courses: 0.18, quoins: 0.4 } }) },
  // Büyük Hendek, west side: an office of the sixties with bands of windows, then a taller house
  { outline: '-51,-36 -46.1,-28.8 -36.7,-37.1 -42,-43.4', height: 13.5, age: 60, use: 'office', style: 'ribbon', seed: 5 },
  { outline: '-51,-36 -42,-43.4 -48.2,-50.7 -57.3,-43.5', height: 20, age: 90, seed: 8, style: flats({ walls: plaster(0xd8d2c4) }) },
  // the wedge between the two Hendek streets, the square's stage: taupe, white frames, a long balcony, navy awnings
  { outline: '-19.9,-30.4 -12.6,-37.1 -12.2,-39.2 -28.9,-59.4 -38.4,-52', height: 26, age: 105, seed: 40,
    style: flats({ walls: plaster(0xa79f98), frames: WHITE, awnings: NAVY, fascias: NAVY, roof: 'mansard', slates: [0x5a5c5e], grounds: [['shop', 1]], extras: { balconies: 1, awnings: 1 }, walling: { over: ['surround'], courses: 0.2, quoins: 0.45 } }) },
  { outline: '-18.8,-77.8 -28.5,-69.1 -14.2,-51.4 -10,-53.7 -3.1,-72.2', height: 21, age: 95, seed: 11, style: flats({ walls: [['brick', [0xa0583f]]], extras: {} }) },
  // north-east, Şahkapısı: pale yellow and grey, one with two brown bays of boards
  { outline: '7,-46.5 11.1,-45.3 14.3,-54.7 10.2,-56.1', height: 14, age: 120, seed: 14, style: flats({ walls: plaster(0xe3d6ac), roof: 'hip', extras: {} }) },
  { outline: '10.4,-42.7 19.4,-41.2 24.1,-57.4 16.2,-60.1', height: 17.5, age: 125, seed: 27,
    style: flats({ walls: plaster(0xe0dccf), frames: [0x4a3222], roof: 'hip', grounds: [['shop', 1]], extras: { oriels: 1, awnings: 1 }, awnings: [0xe6e0d0], bays: { windows: [1], at: 'ends', depth: 0.8, foot: 'brackets', timber: true } }) },
  { outline: '19.4,-41.2 27.1,-40.3 26.8,-52.2 28.2,-52.1 28.4,-56.6 24.1,-57.4', height: 20, age: 115, seed: 31, style: flats({ walls: plaster(0xb9b3a6), extras: { balconies: 1 } }) },
  { outline: '32.1,-62.3 29,-48.3 27.5,-48.2 28,-42.2 29.8,-40.2 40.4,-41.1 42.3,-41.3 44.9,-45.6 48.9,-49.5 50.2,-54.5 35.5,-64.7', height: 17, age: 110, seed: 36,
    style: flats({ walls: plaster(0xe2d8bd), roof: 'flat', awnings: [0x9c2a26], grounds: [['shop', 1]], extras: { awnings: 1, balconies: 1 } }) },
  // the low arcade in the east, which leaves the sky open: two storeys of broad shop windows
  { outline: '41.8,-33 48.4,-18.6 53.9,0.1 60.5,-2.1 60.5,-5.7 63.7,-7 64.1,-10.9 53,-47.2', height: 8.4, age: 55, use: 'shop', seed: 2,
    style: { like: 'infill', walls: [['concrete', [0xcbbe9f]]], grounds: [['shop', 1]], setbacks: 0, extras: {}, storey: 3.2, ground: 3.6 } },
  // Camekan, right side: long and low under red tiles; left side: blue-grey with white mouldings and bays
  { outline: '21.3,18 30.6,27.9 28.8,29.5 32.4,33.3 35.3,31.1 45.1,42.7 50,38.1 27.8,12.4', height: 7.6, age: 130, seed: 6,
    style: flats({ walls: plaster(0xd9ccb0), roof: 'hip', slates: [0xa8674e], grounds: [['shop', 1]], storey: 2.9, ground: 3.6, extras: { awnings: 1 }, walling: { over: ['none'] }, top: 'plain' }) },
  { outline: '10.5,14 4.8,19.9 10.9,25.8 16.6,20', height: 17, age: 115, seed: 17,
    style: flats({ walls: plaster(0x8fa0a8), frames: WHITE, fascias: [0x24382c], roof: 'hip', grounds: [['shop', 1]], extras: { oriels: 1 }, bays: { windows: [1, 2], at: 'middle', depth: 0.9, foot: 'brackets' } }) },
  { outline: '10.9,25.8 14,29.1 18.9,23.8 15.6,21', height: 16, age: 110, seed: 18, style: flats({ walls: plaster(0xd6bb8c), grounds: [['shop', 1]], extras: { balconies: 1 } }) },
  { outline: '18.5,25.2 14.1,30.1 24.5,38 27.6,33', height: 17.5, age: 115, seed: 19,
    style: flats({ walls: plaster(0x9fb0b4), frames: WHITE, fascias: [0x1f2022], roof: 'flat', grounds: [['shop', 1]], extras: { oriels: 1 }, bays: { windows: [2, 1], at: 'middle', depth: 0.9, foot: 'brackets' } }) },
]);
