/**
 * The side drives of İhsan Doğramacı Bulvarı where the map falls short of the pictures from above and from the road (road/14, 17, 21, 23, 33, 35, 69, 71). Metres on the map; the depths and
 * breadths are read off the pictures from above, to about a metre.
 * @module
 */

/** The drives the map does not have: that by the security cabin behind the hotel, the two into the yards of the sheds across the boulevard, and the middle of the hotel's mouth. */
export const UNMAPPED = [
  { way: 'cabin', width: 7.6, line: '1270.6,-682.6 1259,-682.2 1250,-681 1240,-676.6 1233,-668.5' },
  { way: 'sheds', width: 6.4, line: '1259.2,-775.4 1272,-777 1288,-782 1303,-783.4' },
  { way: 'works', width: 6.2, line: '1278.4,-691.4 1291,-693.4 1310,-696 1326,-698.6' },
  { way: 'hotel', width: 6, line: '1289.3,-602.4 1284.8,-599 1275,-595.6' }, // its three ways meet on one floor of pavers (road/23)
];

/** What the map draws up to the boulevard and ends in a yard behind the railing (road/33): the way's number, and its line. */
export const CUT_SHORT = new Map([[208807792, '1116.8,-1087.2 1147.7,-1108.6 1231.5,-1109.7']]);

const RED = 0xb5432f,
  WHITE = 0xeae8e2,
  BAR = { kind: 'boom', stripeColour: WHITE, pick: 0.4 };

/** What stands at their gates, rows of `buildFitting`; `solid` half the breadth, half the depth and the height of what one cannot walk through. */
export const DRIVE_THINGS = [
  // the drive south of the offices is shut: a bar, and cones before it (road/17)
  { ...BAR, x: 1228.3, z: -844.3, ax: -0.88, az: -0.475, long: 6.3, size: [0.32, 0.32, 1.05], box: RED, colour: WHITE, stripe: 0.12 },
  { kind: 'cones', count: 5, x: 1228.4, z: -851.4, ax: 0.88, az: 0.475, pick: 0.3 },
  { kind: 'gatePost', x: 1229.8, z: -845.5, ax: 1, az: 0, pick: 0.5, room: 1, solid: [0.24, 0.24, 1.34] },
  { kind: 'gatePost', x: 1231.4, z: -846.4, ax: 1, az: 0, pick: 0.5, room: 1, solid: [0.24, 0.24, 1.34] },
  // behind the hotel: the cabin with its door open, the bar down across the drive (road/35)
  { kind: 'guardCabin', text: 'GÜVENLİK', door: 1.75, x: 1254.6, z: -687.9, ax: 0.78, az: -0.626, pick: 0.5, solid: [1.3, 0.9, 2.5] },
  { ...BAR, x: 1251.9, z: -685.7, ax: -0.05, az: 0.9987, long: 8.6, size: [0.34, 0.34, 1], box: 0xb06a52, colour: WHITE, stripe: 0 },
  // the offices' gate, and the posts down the gore between its lane and the boulevard (road/14)
  {
    ...{ kind: 'guardHouse', x: 1229.4, z: -1155.6, ax: -0.93, az: 0.36, pick: 0.5, wide: 3, deep: 2.4, high: 2.9, eave: 0.12, solid: [1.5, 1.2, 2.9] },
    ...{ colour: 0x7d4a3d, wear: 0.3, roof: 0x4c3833, windows: { front: [[0.12, 0.88]], left: [[0.2, 0.8]] }, doors: { right: [[0.3, 0.7]] } },
  },
  { ...BAR, x: 1223.2, z: -1156.9, ax: -0.36, az: -0.93, long: 7, size: [0.34, 0.34, 1.05], box: RED, colour: WHITE, stripe: 0.3, stripeColour: RED },
  // the gore falls away: each stands on its own ground
  ...Array.from({ length: 9 }, (_, i) => ({ kind: 'flexPosts', colour: 0xb8624a, x: 1235.2 + 0.79 * (i - 4), z: -1189 + 3 * (i - 4), ax: 1, az: 0, pick: (i * 0.37) % 1 })),
  { kind: 'flexPosts', colour: 0xb8624a, count: 4, apart: 2.2, x: 1279.6, z: -592.6, ax: 0.99, az: -0.09, pick: 0.2 }, // at the hotel's lawn (road/23)
  // the hotel's sign, read by who comes from the north, and the stop sign for who leaves (road/23)
  { kind: 'guidePylon', text: 'B', colour: 0xf8f8f6, wear: 0.08, high: 5.8, wide: 1.4, head: [2.2, 1.15], x: 1288, z: -573, ax: -0.98, az: 0.2, pick: 0.5, solid: [0.7, 0.21, 5.8] },
  { kind: 'roadSign', face: 'stop', text: 'DUR', up: 2.1, x: 1279.7, z: -588, ax: 0.1, az: 0.995, pick: 0.5, room: 1.5, solid: [0.06, 0.06, 2.4] },
]; // prettier-ignore

/** The garden between both drives of the offices: green mesh on a low wall of stone (road/17). */
export const GARDEN_WIRE = {
  ...{ high: 1.5, post: 2.4, half: 0.028, colour: 0x3f5a46, wear: 0.4, wall: { high: 0.85, thick: 0.38, stuff: ['stone', 0x9d9488, 0.62] } },
  line: '1207,-853 1214.5,-856 1221.4,-860.7 1225,-863.6 1226.8,-863.9 1227.8,-862.8 1227.4,-861 1225.9,-858.5 1220.6,-848.5 1215.2,-838.5',
}; // prettier-ignore

/** The trodden asphalt between that wall and the kerb. */
export const GARDEN_WALK = '1232.6,-869.2 1229.7,-863.6 1227.3,-859.2 1222,-849.2 1216.6,-839.2';

/** What is planted on the hotel's lawn, `[kind, size, 'x,z ...']`: a broad clipped conifer with low ones before it (road/23). */
export const LAWN_PLANTS = [['goldenCypress', 0.62, '1281,-575.5'], ['creepingJuniper', 0.5, '1284.4,-579 1282.6,-579.6 1280.8,-579.9 1279,-579.6 1277.4,-578.8']]; // prettier-ignore

/** What the drives are laid with. The hotel's have grey pavers up to the boulevard's asphalt (road/23). */
export const DRIVE_STUFF = {
  pavers: { surface: 'setts', seed: 6, colour: 0xc7b8ac, wear: 0.62 },
  worn: { colour: 0x8a867f, wear: 0.66 }, // older than the boulevard's and patched, of the same grey (road/21, 35)
  bleached: { colour: 0xc3bbae, wear: 0.7 }, // the forecourt by the cabin, far paler than the carriageway beside it (road/35)
  gate: { colour: 0xb5ada2, wear: 0.66 }, // the roads inside the eastern gate and the boulevard before it: 0.57 of the white of its crossings (road/64)
  towardsGate: { colour: 0xa09b92, wear: 0.58 },
  fresh: { colour: 0x6d6c6b, wear: 0.4 }, // 1600. Cadde was laid anew
};
/** @param {number} z Metres on the map. @returns {{ colour: number, wear: number } | null} What the boulevard is laid with there by the eastern gate; null where it has its own asphalt. */
export const stuffByGate = z => (z > -31 ? DRIVE_STUFF.gate : z > -150 ? DRIVE_STUFF.towardsGate : null);
/** Where the boulevard and the gate's two mouths cross, between the stop lines: what of it no road covers is of their asphalt too. Corners `[x, z]`. */
export const GATE_CROSSING = [[1390, -31], [1416, -31], [1416, 34], [1390, 34]]; // prettier-ignore
/** The open floor in the middle of that crossing: no island stands there, and the boulevard's narrow one begins at the zebra (road/97). Corners `[x, z]`. */
export const GATE_MIDDLE = [[1400, -16.9], [1410.5, -16.9], [1410.5, -1.2], [1400, -1.2]]; // prettier-ignore
/**
 * The car park between the boulevard and the lane to the houses south of the eastern gate, with its one mouth on that lane (road/97, which the map lacks): two rows and the way between them, and
 * lawn in the corner by the mouth. It lies evenly between the two roads, which climb to the south side by side and two metres apart in height; no picture tells it nearer.
 */
export const GATE_PARK = {
  points: [[1368, 15.5], [1384.8, 15.5], [1384.8, 61], [1379.5, 61], [1379.5, 65.2], [1368, 65.2], [1368, 57], [1373.3, 57], [1373.3, 51.2], [1356.6, 51.2], [1356.6, 45.7], [1368, 45.7]],
  y: (x, z) => 3.1 + 0.05 * (x - 1368) + 0.072 * (z - 48),
  ...{ first: true, flat: 1.5, blend: 9, bank: 2 },
}; // prettier-ignore
/** Which of them is not `worn`, by its way; those with a name of their own are `fresh`. The way in from the eastern gate and its lanes are as pale as its circle (road/28 to 30, 64). */
export const LAID_WITH = new Map([
  ...[227268457, 227268495, 227268534, 'hotel'].map(way => [way, 'pavers']),
  ['cabin', 'bleached'],
  ...[204495322, 848617139, 848617141, 848617142, 848617143, 1537464252].map(way => [way, 'gate']),
]);
/** The asphalt of the strips that stay on the land, bleached by the sun. */
export const STRIP_STUFF = { surface: 'asphalt', colour: 0xc2bfb7, wear: 0.85, group: 'paving' };
/** The trodden asphalt by the garden's wall, `width` metres from the wall to the kerb. */
export const WALK_STUFF = { surface: 'asphalt', colour: 0x77746e, wear: 0.8, group: 'paving', width: 3.1 };
