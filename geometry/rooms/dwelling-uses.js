/**
 * The rooms of a house where many live: a bedroom for one, two or three with a desk for each, the kitchen of a floor, where one eats what was cooked there,
 * the laundry, the showers, a hall to study in and a corner with a television.
 *
 * ```js
 * import { bedroom } from 'roamwright/geometry/rooms/dwelling-uses.js';
 *
 * const room = { name: '214', use: bedroom({ sleepers: 2, isMirrored: true, covers: [0x7b8ea3, 0xb5655a] }), serves: 'bedroomForTwo' };
 * ```
 *
 * @level place
 * @need the rooms of a student residence, a hostel, a barracks of today or a boarding school: bedrooms, a shared kitchen, a laundry, showers
 * @module
 */

import { belongings } from './belongings.js';

const BIRCH = 0xdcc7a4,
  COVERS = [0x8c9bb0, 0xa8584c, 0xd9d3c4], // of the beds, one after another
  OTHER = { left: 'right', right: 'left' },
  ON_DESKS = [
    ['openBook'],
    ['papers'],
    ['mug'],
    ['pencilPot'],
    ['waterBottle'],
    ['book'],
    ['paperCup'],
  ],
  BY_DESKS = [['dayPack', { color: 0x2d3a4a }], ['dayPack', { color: 0x6b2f33 }], ['sportsBag'], ['clothBag']]; // prettier-ignore

const LONG_ROOM = 6, // metres needed for two beds end to end beyond the one under the window
  BROAD_ROOM = 4.25, // wide enough for a bed alongside the door
  BESIDE = 0.765, // metres kept free to each side of the middle of a door
  BED = [1.01, 2.06]; // metres a bed takes, across and along

/**
 * For how many a bedroom of a residence has room, each with a bed, a desk and a wardrobe.
 * @param {number} wide Metres between its side walls. @param {number} deep From its window to its door.
 * @returns {number} 1, 2 or 3.
 */
export const sleepersIn = (wide, deep) =>
  (wide >= BROAD_ROOM && deep >= 4.6) || (wide >= 3.12 && deep >= LONG_ROOM)
    ? 3
    : (wide >= 3.3 && deep >= 4.3) || (wide >= 2.7 && deep >= 4.85)
      ? 2
      : 1;

/**
 * Where the door of a `bedroom` is to be: clear of the beds and of the wardrobes.
 * @param {number} sleepers @param {number} wide Metres between its side walls. @param {boolean} [isMirrored]
 * @returns {number} Metres from the middle of its wall to the right, as one stands in the door and looks at the window.
 */
export function doorOfBedroom(sleepers, wide, isMirrored = false) {
  let off = 0.2;
  if (sleepers === 3) off = wide < BROAD_ROOM ? 0.1 : BED[1] + BESIDE - wide / 2;
  else if (sleepers === 2) off = wide < 3.3 ? -0.7 : BED[0] + BESIDE - wide / 2;
  return isMirrored ? -off : off;
}

/**
 * What stands in a bedroom: along one wall the beds, their heads to the window's end, along the other the desks with their shelves, and by the door the wardrobes
 * and a small refrigerator. The wall of its door is its front.
 *
 * @param {object} [o]
 * @param {number} [o.sleepers=1] For how many it is: so many beds, desks, chairs, shelves and wardrobes.
 * @param {number} [o.deep=4.7] Metres from its window to its door. At six metres two of three beds stand end to end, leaving the doorway clear in a narrow room.
 * @param {boolean} [o.isMirrored=false] The beds stand along the right wall in place of the left one.
 * @param {number} [o.wood] The colour of its furniture.
 * @param {number[]} [o.covers] Of the beds' covers, one after another.
 * @param {number} [o.cloth] Of the chairs.
 * @param {number} [o.left=1.6] How much lies about on each desk, 0 to 4 things in the mean; 0 for a room nobody has moved into.
 * @param {number} [o.seed=1] Whose room it is: what is on the shelves and the walls, by the beds and on the wardrobes. Give each room its own.
 * @param {number} [o.dries] In what share of the rooms a rack with washing stands by the window, as `belongings` has it; 0 for none.
 * @param {boolean} [o.fridge=true] Whether it has a small refrigerator.
 * @returns {import('./room-uses.js').Placed[]} A use, as `ROOM_USES` has them.
 */
export function bedroom({
  sleepers = 1,
  deep = 4.7,
  isMirrored = false,
  wood = BIRCH,
  covers = COVERS,
  cloth = 0x23262b,
  left = 1.6,
  seed = 1,
  dries,
  fridge = true,
} = {}) {
  const inLine = sleepers === 3 && deep >= LONG_ROOM,
    side = isMirrored ? 'right' : 'left',
    desks = OTHER[side],
    // as one faces a wall, the window's end is at the right of the left one and at the left of the right one
    from = (wall, share) => (wall === 'left' ? 1 - share : share),
    places = Array.from({ length: sleepers }, (_, i) => i),
    corner = isMirrored ? 1 : 0,
    head = isMirrored ? -1 : 1,
    // the share along a side wall at which what is so long has its middle so many metres from the window
    middle = (at, long) => (at - long / 2) / (deep - long),
    // A third bed goes across the entrance wall only where the side cannot take it.
    beds =
      sleepers < 3
        ? places.map(i => ({ against: side, along: from(side, i / 2), head }))
        : [
            { against: 'back', along: corner, head: -head },
            { against: side, along: from(side, middle(2.05, 2)), head },
            inLine ? { against: side, along: from(side, middle(4.15, 2)), head } : { against: 'front', along: 1 - corner, head },
          ],
    [desk, press] = sleepers < 3 ? [1.2, 0.8] : [1, 0.55], // metres each has of the walls
    // the wall over each bed, as `against` and `along` have it for a thing so long
    overBed = (i, long) =>
      sleepers === 3 && i === 2 && !inLine
        ? { against: 'front', along: 1 - corner }
        : { against: side, along: from(side, middle((sleepers < 3 ? [1.05, 3.1] : [0.5, 2.05, 4.15])[i], long)) },
    wardrobe = i => {
      if (sleepers < 3) return { against: [desks, side, 'front'], along: 0.5 };
      if (inLine) return { against: desks, along: from(desks, middle(3.47 + i * 0.6, press)) };
      const first = i ? desks : side;
      return { against: [first, OTHER[first]], along: from(first, middle([deep / 2 + 1.03, 3.47, 4.07][i], press)) };
    },
    theirs = places.map(i => belongings({ left, dries, seed: seed * 17 + i, desk, press, over: long => overBed(i, long) }));
  return [
    ...beds.map(({ head: end, ...where }, i) => ({
      ...{ thing: 'drawerBed', ...where, off: 0.02, needed: true },
      told: { head: end, wood, cloth: covers[i % covers.length] },
      ...theirs[i].bed,
    })),
    ...places.flatMap(i => {
      const along = from(desks, sleepers > 1 ? (sleepers > 2 ? middle(0.52 + i * 1.05, desk) : i * 0.33) : 0.3);
      return [
        {
          ...{ thing: 'deskRun', against: desks, along, off: 0.01, needed: true, told: { wide: desk, color: wood } },
          ...{ seats: ['swivelChair', { shell: cloth }], sides: 1, many: 1, askew: left ? 0.8 : 0.1 },
          bears: theirs[i].desk,
          left: { many: left, of: ON_DESKS },
          down: { many: left ? 0.45 : 0, of: BY_DESKS },
        },
        { thing: 'boxShelf', against: desks, along, off: 0, up: 1.28, flat: true, told: { wide: desk, wood, full: theirs[i].full } },
        ...theirs[i].walls,
      ];
    }),
    ...places.map(i => ({
      ...{ thing: 'wardrobe', off: 0.02, ...wardrobe(i) },
      ...{ needed: true, told: { wide: press, color: wood }, bears: theirs[i].wardrobe },
    })),
    ...(fridge ? [{ thing: 'smallFridge', against: ['front', desks, side], along: corner }] : []),
    { thing: 'wasteBin', against: ['front', desks], along: 0.6 },
    ...theirs
      .flatMap(({ floor }) => floor)
      .map(({ along, isByWindow, ...thing }) => ({
        ...thing,
        against: isByWindow ? 'back' : ['front', desks, side],
        along: from(desks, along),
      })),
    ...(theirs[0].rug ? [{ thing: 'rug', along: [0.5, 0.45], flat: true, told: theirs[0].rug, least: 11 }] : []),
  ];
}

const TABLES = {
  thing: 'footTable',
  told: { wide: 0.8, deep: 0.8, round: false, top: 0xb08d66 },
  seats: 'shellChair',
  sides: 2,
  many: 1,
  askew: 0.6,
};

/**
 * The rooms of a dwelling, by name, as `ROOM_USES` has them.
 * @type {Object<string, import('./room-uses.js').Placed[]>}
 */
export const DWELLING_USES = {
  bedroomForOne: bedroom(),
  bedroomForTwo: bedroom({ sleepers: 2 }),
  bedroomForThree: bedroom({ sleepers: 3 }),
  sharedKitchen: [
    {
      ...{ thing: 'kitchenCounter', against: ['left', 'right', 'back'], along: 0.75, needed: true },
      bears: [['pan', 0.1, 0.1, {}, 0.6], ['mug', 0.5, 0.3], ['bottle', 0.9, -0.4]], // prettier-ignore
    },
    { thing: 'ovenColumn', against: ['left', 'right', 'back'], along: 0.2, needed: true },
    { thing: 'hungCupboards', against: ['left', 'right', 'back'], along: 0.75, off: 0, up: 1.5, flat: true },
    { thing: 'kitchenCounter', against: 'right', along: 0.3, least: 14, bears: [['snackOven', -0.3, 0], ['choppingBoard', 0.7, 0.1]] }, // prettier-ignore
    { thing: 'hungCupboards', against: 'right', along: 0.3, off: 0, up: 1.5, flat: true, least: 14 },
    { thing: 'refrigerator', against: ['right', 'front', 'left'], along: 0.95, told: { color: 0xe9ebea }, needed: true },
    { thing: 'refrigerator', next: 0.04, told: { color: 0xe9ebea }, least: 16 },
    { ...TABLES, along: [0.5, 0.72], rows: [3, 2], beside: 0.6, aisle: 1.5, strewn: 0.06, least: 18, left: { many: 0.5, of: [['mug'], ['plate'], ['napkinBox']] } },
    { thing: 'noticeBoard', against: ['front', 'right', 'left'], along: 0.8, off: 0, up: 1.1, flat: true, told: { wide: 0.9, high: 0.7 } },
    { thing: 'wallClock', against: ['front', 'right'], along: 0.5, off: 0, up: 2.1 },
    { thing: 'sortingBins', against: ['front', 'left', 'right'], along: 0.05, least: 12 },
  ], // prettier-ignore
  eatingRoom: [
    { ...TABLES, along: [0.5, 0.5], rows: [6, 5], beside: 0.8, aisle: 1.5, way: 0.8, strewn: 0.06, needed: true, left: { many: 0.6, of: [['mug'], ['teaGlass'], ['napkinBox'], ['plate']] } },
    { thing: 'refrigerator', against: ['left', 'right'], along: 0.05, told: { color: 0xe9ebea } },
    { thing: 'wallScreen', against: 'back', along: 0.5, off: 0, up: 1.5, least: 24 },
    { thing: 'sortingBins', against: ['front', 'left'], along: 0.95 },
  ], // prettier-ignore
  laundry: [
    { thing: 'laundryTower', against: ['left', 'right', 'back'], along: 0.6, needed: true },
    { thing: 'laundryTower', against: 'left', along: 0.5, every: 0.63 },
    { thing: 'laundryTower', against: 'right', along: 0.5, every: 0.63, least: 30 },
    { thing: 'steelTable', along: [0.5, 0.6], told: { wide: 1.8, deep: 0.8 }, least: 14, left: { many: 0.6, of: [['foldedCloth']] } },
    { thing: 'bench', against: ['right', 'front'], along: 0.6, down: { many: 0.5, of: [['clothBag'], ['basket']] } },
    { thing: 'noticeBoard', against: ['right', 'front'], along: 0.3, off: 0, up: 1.1, flat: true, told: { wide: 0.8, high: 0.6 } },
    { thing: 'wasteBin', against: ['front', 'right'], along: 0.95 },
  ], // prettier-ignore
  showerRoom: [
    { thing: 'showerRow', against: ['left', 'right', 'back'], along: 0.6, off: 0, told: { showers: 2 }, needed: true },
    { thing: 'showerRow', against: 'right', along: 0.4, off: 0, told: { showers: 2 }, least: 20 },
    { thing: 'changingBench', against: ['front', 'right', 'left'], along: 0.6, told: { wide: 1.2 } },
    { thing: 'floorDrain', along: [0.5, 0.45], flat: true, told: { long: 1 } },
    { thing: 'mopBucket', against: ['front', 'right'], along: 0.02 },
  ],
  studyHall: [
    {
      ...{ thing: 'tubeTable', told: { wide: 2.4, deep: 1.2, top: { color: 0xf0efea } }, along: [0.5, 0.5], needed: true },
      ...{ rows: [4, 4], beside: 0.9, aisle: 1.7, strewn: 0.04, seats: 'paddedChair', sides: 2, many: 2, askew: 0.5 },
      left: { many: 0.9, of: [['openBook'], ['papers'], ['laptop'], ['mug'], ['waterBottle']] },
      down: { many: 0.15, of: BY_DESKS },
    },
    { thing: 'framedPicture', against: ['left', 'right'], along: 0.4, off: 0, up: 1.4, every: 4, flat: true },
    { thing: 'pottedPlant', against: ['back', 'left'], along: 0.98 },
    { thing: 'sortingBins', against: ['front', 'right'], along: 0.9 },
    { thing: 'wallClock', against: ['front', 'back'], along: 0.5, off: 0, up: 2.1, once: true },
  ],
  televisionRoom: [
    { thing: 'wallScreen', against: 'back', anyway: true, along: 0.5, off: 0, up: 1.2, needed: true },
    { thing: 'sofa', along: [0.5, 0.55], needed: true },
    { thing: 'sofa', against: ['left', 'right'], along: 0.5, off: 0.1, least: 18 },
    { thing: 'armchair', along: [0.2, 0.4], yaw: 0.9, least: 14 },
    { thing: 'footTable', along: [0.5, 0.34], told: { wide: 0.9, deep: 0.5, high: 0.42 }, least: 14, left: { many: 0.8, of: [['mug'], ['paperCup'], ['papers']] } },
    { thing: 'pottedPlant', against: ['back', 'left'], along: 0.02 },
    { thing: 'wasteBin', against: ['front', 'right'], along: 0.9 },
  ], // prettier-ignore
};
