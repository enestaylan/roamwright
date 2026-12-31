/**
 * How the shops of a mall are fitted out, each a list as `ROOM_USES` has them: clothes, shoes, a chemist's, jewels, spectacles, telephones, toys, things for the home, a hairdresser, a department store, a furniture shop, a counter that sells food and the tables before it, an eating place. They look
 * to their open front: a room of a plan says `towards` the way in: into the shop, away from that side.
 *
 * What the shelves of these shops hold goes by names (`'boxes'`, `'bottles'`, `'books'`, `'folded'`, `'shoes'`); {@link stockedWith} puts a world's own goods in their place, with
 * labels of its own.
 *
 * ```js
 * import { MALL_USES, stockedWith, splitTableRows } from 'roamwright/geometry/rooms/mall-uses.js';
 *
 * const MY_COATS = { form: 'garment', wide: 0.06, high: 1.1, deep: 0.46, color: 0x7a2a3a, hangs: true },
 *   MY_PILLS = { form: 'carton', wide: 0.09, high: 0.06, deep: 0.05, labels: ['pills', 'plasters'] };
 * const dining = splitTableRows(MALL_USES.eatingPlace, { count: 3, first: 0.7, second: 0.3 });
 * const chemist = [...stockedWith(MALL_USES.chemistShop, { boxes: MY_PILLS }, { tickets: ['price'] }), { thing: 'pottedPlant', against: 'front', along: 0.95 }];
 * const room = { name: 'corner', use: 'clothesShop', towards: '-z', sides: { walk: 'open' }, style: { clothesRail: { goods: { goods: MY_COATS } } } };
 * ```
 *
 * @level place
 * @need a shop of a mall with the goods and labels of my own world on its shelves
 * @module
 */

const STEP = 1.95, // metres from one wall shelf to the next
  along = (thing, against, told, more) => ({ thing, against, along: 0.5, every: STEP, told, ...more }),
  // Follow the true wall behind a cut corner. Keep the shelves low under windows.
  shelved = (against, told) => along('displayShelves', against, told, { up: 0, underSill: { high: 0.95, shelves: 3 } }),
  wallRun = told => [shelved('left', told), shelved('right', told)],
  tall = { high: 2.2, shelves: 6, wide: 1.8, deep: 0.32 },
  pay = (at = 0.5, off = 1) => ({ thing: 'shopCounter', against: 'back', along: at, off }),
  walnut = 0x7a5638,
  plant = { thing: 'pottedPlant', against: 'back', along: 0.03 },
  // large pictures over what stands along a wall
  pictures = (against, up = 2.45, every = 3.6) => ({
    thing: 'framedPicture',
    against,
    along: 0.5,
    every,
    up,
    told: { wide: 1.6, high: 1.05 },
  });

/**
 * What stands in each kind of shop, what matters most first: the counter one pays at, what covers the walls, what stands free in the middle.
 *
 * @type {Object<string, import('./room-uses.js').Placed[]>}
 */
export const MALL_USES = {
  clothesShop: [
    pay(0.5, 0.9),
    { thing: 'wallMirror', against: 'back', along: 0.12, up: 0.2, told: { wide: 0.9, high: 1.9 } },
    { thing: 'wallMirror', against: 'back', along: 0.88, up: 0.2, told: { wide: 0.9, high: 1.9 } },
    { thing: 'dressForm', against: 'front', along: 0.12, off: 0.5 },
    { thing: 'dressForm', against: 'front', next: 0.4, told: { coat: 0xb9a58a, skirt: 0x3a3f44 } },
    { thing: 'dressForm', against: 'front', along: 0.88, off: 0.5, told: { coat: 0x8a3a34 } },
    along('clothesRail', 'left', { wide: 1.7, wall: true, high: 1.7 }, { every: 1.9 }),
    along('clothesRail', 'right', { wide: 1.7, wall: true, high: 1.7 }, { every: 1.9 }),
    shelved('back', { ...tall, high: 2, goods: 'folded' }),
    ...['left', 'right', 'back'].map(side => pictures(side)),
    { thing: 'table', along: [0.5, 0.78], rows: [3, 1], beside: 2.2, told: { wide: 1.5, deep: 0.8, high: 0.7, wood: 0xc9a77a }, bears: [['foldedCloth', -0.5, 0], ['foldedCloth', 0.1, 0.2], ['foldedCloth', 0.6, -0.1]] }, // prettier-ignore
    { thing: 'clothesRail', along: [0.5, 0.42], rows: [5, 4], beside: 0.9, aisle: 1.3 },
  ],
  shoeShop: [
    pay(0.15),
    ...wallRun({ ...tall, goods: 'shoes' }),
    shelved('back', { ...tall, goods: 'shoes' }),
    ...['left', 'right'].map(side => pictures(side)),
    { thing: 'paddedBench', along: [0.5, 0.42], rows: [2, 2], beside: 2.4, aisle: 2.2 },
    { thing: 'displayShelves', along: [0.5, 0.85], told: { sides: 2, high: 1.1, shelves: 3, wide: 1.6, goods: 'shoes' } },
  ],
  chemistShop: [
    { thing: 'shopCounter', against: 'back', along: 0.5, off: 1.3, told: { wide: 2.6 } },
    shelved('back', { ...tall, goods: ['boxes', 'bottles'] }),
    ...wallRun({ ...tall, goods: ['boxes', 'bottles'] }),
    pictures('back'),
    {
      thing: 'displayShelves',
      along: [0.5, 0.6],
      rows: [2, 1],
      beside: 1.4,
      told: { sides: 2, high: 1.35, shelves: 4, wide: 1.5, goods: ['bottles', 'boxes'] },
    },
  ],
  jewelShop: [
    { thing: 'shopCounter', against: 'back', along: 0.5, off: 1 },
    along('showcase', 'left', undefined, { every: 1.7 }),
    along('showcase', 'right', undefined, { every: 1.7 }),
    ...['left', 'right', 'back'].map(side => pictures(side)),
    { thing: 'glassCase', along: [0.5, 0.55], rows: [2, 3], beside: 1.2, aisle: 1.3 },
  ],
  spectacleShop: [
    { thing: 'officeDesk', against: 'back', along: 0.5, off: 1, seats: 'swivelChair', sides: 1, bears: [['monitor', -0.4, 0]] },
    ...wallRun({
      ...tall,
      deep: 0.22,
      shelves: 8,
      goods: { form: 'pack', wide: 0.13, high: 0.045, deep: 0.05, gap: 0.05, stuff: 'polished', run: 2, gloss: 0.9 },
    }),
    { thing: 'wallMirror', against: 'back', along: 0.12, up: 0.7, told: { wide: 0.6, high: 1 } },
    { thing: 'glassCase', along: [0.5, 0.55], rows: [1, 2], aisle: 1.5 },
  ],
  phoneShop: [
    pay(0.5),
    {
      thing: 'table',
      along: [0.5, 0.5],
      rows: [2, 2],
      beside: 1.3,
      aisle: 1.5,
      told: { wide: 1.8, deep: 0.8, high: 0.92, wood: 0xc9a77a },
      left: { many: 3, of: [['laptop'], ['cardReader']] },
    },
    ...wallRun({ ...tall, goods: 'boxes' }),
    { thing: 'wallScreen', against: 'back', along: 0.5, up: 1.7 },
    ...['left', 'right'].map(side => pictures(side)),
  ],
  toyShop: [
    pay(0.15),
    ...wallRun({ ...tall, goods: ['boxes', 'books'] }),
    shelved('back', { ...tall, goods: 'boxes' }),
    {
      thing: 'displayShelves',
      along: [0.5, 0.5],
      rows: [2, 3],
      beside: 1.2,
      aisle: 1.4,
      told: { sides: 2, high: 1.35, shelves: 4, wide: 1.8, goods: ['boxes', 'books'] },
    },
    ...['left', 'right', 'back'].map(side => pictures(side)),
  ],
  homeShop: [
    pay(0.12),
    ...wallRun({ ...tall, goods: ['boxes', 'bottles', 'folded'] }),
    shelved('back', { ...tall, goods: 'folded' }),
    {
      thing: 'table',
      along: [0.5, 0.55],
      rows: [2, 3],
      beside: 1.3,
      aisle: 1.4,
      told: { wide: 1.6, deep: 0.9 },
      left: { many: 4, of: [['bowl'], ['jug'], ['dish'], ['cup'], ['decanter']] },
    },
    ...['left', 'right', 'back'].map(side => pictures(side)),
  ],
  hairdresser: [
    along('wallMirror', 'left', { wide: 1, high: 1.3 }, { every: 1.6, up: 0.8 }),
    along('swivelChair', 'left', undefined, { every: 1.6, off: 0.7 }),
    { thing: 'washbasins', against: 'back', along: 0.6 },
    { thing: 'paddedBench', against: 'right', along: 0.75 },
    { thing: 'shopCounter', against: 'right', along: 0.25, off: 0.9 },
    plant,
  ],
  // a whole storey of clothes: rails in two fields, folded and hung goods along every wall
  departmentStore: [
    pay(0.5, 0.9),
    { thing: 'wallMirror', against: 'back', along: 0.2, up: 0.2, told: { wide: 0.9, high: 1.9 } },
    { thing: 'dressForm', against: 'front', along: 0.3, off: 1 },
    { thing: 'dressForm', against: 'front', next: 0.4, told: { coat: 0x8a3a34 } },
    ...[0.24, 0.76].map(across => ({ thing: 'clothesRail', along: [across, 0.4], rows: [4, 5], beside: 1.1, aisle: 1.5 })),
    shelved('left', { ...tall, goods: 'folded' }),
    shelved('right', { ...tall, goods: ['folded', 'shoes'] }),
    shelved('back', { ...tall, goods: 'folded' }),
    ...['left', 'right', 'back'].map(side => pictures(side, 2.6, 4)),
  ],
  // tables laid as at home, beds in rows, cases and chests along the walls
  furnitureShop: [
    pay(0.5, 0.94),
    ...[0.2, 0.8].map(across => ({
      ...{ thing: 'table', along: [across, 0.45], rows: [2, 4], beside: 2.8, aisle: 3, told: { wide: 1.9, deep: 0.95, wood: walnut } },
      ...{ seats: 'paddedChair', sides: 2, bears: [['bowl', 0, 0]], laid: 0.7 },
    })),
    { thing: 'bed', along: [0.5, 0.35], rows: [3, 3], beside: 1.4, aisle: 1.6 },
    { thing: 'bookcase', against: 'left', along: 0.5, every: 2.2 },
    { thing: 'chestOfDrawers', against: 'right', along: 0.5, every: 1.9 },
    { thing: 'tubChair', against: 'back', along: 0.5, every: 1.4 },
    ...['left', 'right', 'back'].map(side => pictures(side, 2.2, 3)),
  ],
  // the tables before a row of food counters, somewhat askew, a tray left here and there
  foodCourt: [
    {
      ...{
        thing: 'footTable',
        along: [0.5, 0.45],
        rows: [7, 9],
        beside: 1.9,
        aisle: 1.5,
        askew: 0.35,
        joined: 0.5,
        told: { wide: 0.85, round: false },
      },
      ...{ seats: 'shellChair', sides: 2, laid: 0.3 },
      bears: [['mealTray', 0, 0.45], ['mealTray', 0, -0.45, { yaw: Math.PI }], ['napkinBox', 0, 0]], // prettier-ignore
    },
    ...['left', 'right', 'back', 'front'].map(side => pictures(side, 1.7, 3.4)),
    ...['left', 'right'].map(side => ({ thing: 'plantedWall', against: side, along: 0.5, every: 5.2 })),
  ],
  // sold over a counter that closes the front but for a gap at its end, eaten elsewhere; the menu hangs over it, the kitchen lies behind. Its shop has to be open all along its front: in an arcade a `door` nearly as wide as itself
  foodCounter: [
    { thing: 'plainCounter', against: 'front', closes: true, along: 0.02, off: 0.12, told: { wide: 0.95 }, bears: [['till', 0, -0.1]] },
    { thing: 'warmCounter', against: 'front', closes: true, next: 0, told: { wide: 1.7 } },
    { thing: 'coldCounter', against: 'front', closes: true, next: 0, told: { wide: 1.3 } },
    { thing: 'menuBoard', against: 'front', closes: true, flat: true, along: 0.4, off: 0.5, up: 2.3, told: { lit: true, pictures: 0.6, panels: 4 } }, // prettier-ignore
    { thing: 'busyStove', against: 'back', along: 0.2 },
    {
      thing: 'steelTable',
      against: 'back',
      next: 0,
      bears: [
        ['stockPot', -0.4, 0],
        ['platePile', 0.4, 0],
      ],
    },
    { thing: 'refrigerator', against: 'back', along: 0.94 },
    { thing: 'potShelves', against: 'left', along: 0.3 },
    { thing: 'glassRefrigerator', against: 'right', along: 0.8 },
  ],
  eatingPlace: [
    { thing: 'shopCounter', against: 'back', along: 0.2, off: 1 },
    { thing: 'coffeeCounter', against: 'back', next: 0 },
    { thing: 'menuBoard', against: 'back', anyway: true, along: 0.6, off: 0, up: 1.9 },
    { thing: 'drinksCabinet', against: 'back', along: 0.95 },
    {
      ...{ thing: 'table', along: [0.5, 0.75], rows: [6, 6], beside: 1.1, aisle: 1.25, askew: 0.3 },
      told: { wide: 0.95, deep: 0.75 },
      ...{ seats: 'chair', sides: 2, bears: [['teaGlass', -0.4, 0.4], ['napkinBox', 0.1, 0], ['dish', 0.3, -0.4]], laid: 0.4 }, // prettier-ignore
    },
    plant,
  ],
};

/**
 * A shop's list with a world's own goods for those that it only names.
 *
 * @param {import('./room-uses.js').Placed[]} use One of {@link MALL_USES}, or a list like them.
 * @param {Object<string, object | object[]>} wares By the name of what they stand for, `boxes` or `shoes`: a row as `GOODS` of goods-shelves.js has them, or several, of which each run is one.
 *   What is not named here stays as it is.
 * @param {object} [more] What else is said of the shelves that hold them, `{ tickets: ['price'] }`.
 * @returns {import('./room-uses.js').Placed[]} A new list; the one given is as it was.
 */
export function stockedWith(use, wares, more) {
  const named = goods => typeof goods === 'string' && goods in wares;
  return use.map(placed => {
    const goods = [placed.told?.goods ?? []].flat();
    if (!goods.some(named)) return placed;
    return { ...placed, told: { ...placed.told, ...more, goods: goods.flatMap(each => (named(each) ? wares[each] : each)) } };
  });
}

/**
 * Divide the seated tables of a deep dining room into two groups with space for a cross aisle.
 * Other fittings stay put, as do single rows and groups too small to divide.
 *
 * @param {import('./room-uses.js').Placed[]} use A dining room recipe with rows of tables.
 * @param {object} o
 * @param {number} o.count Rows to keep in the first group.
 * @param {number} o.first Centre of the first group as a fraction of the room depth.
 * @param {number} o.second Centre of the other group in the same units.
 * @param {number} [o.askew] Unevenness of the second group, by default that of the original.
 * @returns {import('./room-uses.js').Placed[]} The new recipe, with the same total number of tables.
 */
export function splitTableRows(use, { count, first, second, askew }) {
  return use.flatMap(row => {
    if (!row.seats || !row.rows || count < 1 || count >= row.rows[1]) return [row];
    const [across, deep] = row.rows,
      x = row.along?.[0] ?? 0.5;
    return [
      { ...row, along: [x, first], rows: [across, count] },
      { ...row, along: [x, second], rows: [across, deep - count], askew: askew ?? row.askew },
    ];
  });
}
