/**
 * The inside of 76. Yurt: past the porch a hall between the study hall and the canteen with Bilka in its nose, and over them four floors of rooms for one, with two kitchens, a
 * place to eat and baths on each. The bars to either side of it are plans of their own and shut as yet.
 * @module
 */
import { bedroomsAlong, linesBetween, openShell } from 'roamwright/geometry/premises/residence-floor.js';
import { yurt76 as shell } from '../single.js';
import { KITCHEN, WET, residenceStyle } from './finishes.js';

const LONG = 28.8, // metres
  FRONT = 15.7,
  WALKS = [-11.7, -9.9, -5.7, -3.9], // the two corridors, `walk` along the front and `back` behind the core
  BAYS = Array.from({ length: 9 }, (_, i) => 2.6 + i * 2.95), // the middles of its windows
  LINES = linesBetween(BAYS, 0, LONG),
  GROUND_LINES = [0, 3.12, 6.1, 9.2],
  OPEN = 'open',
  EAST = Math.PI / 2,
  LAMINATE = { surface: 'veneer', colour: 0x6b2a20, wear: 0.15 },
  WOOD = 0xdcc39a;

const opens = (...names) => Object.fromEntries(names.map(name => [name, OPEN])),
  wet = (name, use, to) => ({ name, use, doors: [to], sign: null, ...WET }),
  rooms = o => bedroomsAlong({ along: 'x', most: 1, wood: WOOD, covers: [0xe9e8e4, 0xdcd8ce, 0x8c9bb0, 0xb9a48a, 0x6f8a78], more: { floor: LAMINATE }, ...o }),
  // what every floor has down its middle: baths at both ends, a link by each, and the stairs with their landing
  core = {
    ...{ cut: 'x', at: [4.2, 8.4, 10.2, 18.6, 20.4, 24.6] },
    parts: [
      wet('wc1', 'washroom', 'walk'),
      wet('shower1', 'showerRoom', 'walk'),
      { name: 'link1', sides: opens('walk', 'back', 'stairs') },
      { name: 'stairs' },
      { name: 'link2', sides: opens('walk', 'back') },
      wet('wc2', 'washroom', 'back'),
      wet('shower2', 'showerRoom', 'back'),
    ],
  }; // prettier-ignore

const floorOf = floor => ({
  ...{ cut: 'z', at: WALKS },
  parts: [
    {
      ...{ cut: 'x', at: [LINES[1], LINES[3], LINES[8]] },
      parts: [
        { name: 'kitchen1', use: 'sharedKitchen', doors: ['walk'], ...KITCHEN },
        { name: 'eating', use: 'eatingRoom', doors: [{ to: 'walk', wide: 1 }, { to: 'kitchen1', kind: 'open' }], floor: KITCHEN.floor },
        { cut: 'x', at: LINES.slice(4, 8), parts: rooms({ lines: LINES.slice(3, 9), window: -FRONT, walk: WALKS[0], to: 'walk', first: floor * 100 + 101, seed: 76 + floor }) },
        { name: 'kitchen2', use: 'sharedKitchen', doors: ['walk'], ...KITCHEN },
      ],
    },
    { name: 'walk' },
    core,
    { name: 'back' },
    { cut: 'x', at: LINES.slice(1, -1), parts: rooms({ lines: LINES, window: 0, walk: WALKS[3], to: 'back', first: floor * 100 + 111, seed: 176 + floor }) },
  ],
}); // prettier-ignore

const HALL = {
  name: 'hall',
  doors: [{ at: [23.6, -29.2], wide: 1.9, high: 2.15, leaves: 2, name: 'main', glazed: { wide: 3.2, high: 2.7, across: [0.6, 2, 0.6], up: [2.2, 0.5], frame: 0x44291f }, look: { panes: [1, 1], handle: 'pull', color: 0x44291f } }],
  sides: opens('lobby'),
  columns: { at: [[21.2, -19.6], [21.2, -24.6], [26.2, -19.6], [26.2, -24.6]], wide: 0.42, surface: 'paint', colour: 0xefede7 },
  things: [
    { thing: 'receptionDesk', wide: 2.6, places: [[19.5, -21.6, EAST]] },
    { thing: 'swivelChair', places: [[18.75, -21.6, EAST]] },
    { thing: 'sofa', places: [[27.9, -17.6, -EAST], [25.4, -16.6, Math.PI]] },
    { thing: 'pottedPlant', places: [[19, -28.4, 0], [28, -29.6, 0]] },
    { thing: 'doormat', wide: 2, deep: 1.4, cloth: 0x4a2b2a, places: [[23.6, -27.8, 0]] },
    { thing: 'noticeBoard', wide: 1.6, high: 1, y: 1.1, places: [[18.18, -25.8, EAST]] },
  ],
}; // prettier-ignore

// Bilka, as it is within: a wall of cabinets and shelves beside the way in, dark woven chairs at square tables, pictures between the windows
const DARK_CHAIR = { shell: 0x2b2625 },
  BILKA = [
    { thing: 'drinksCabinet', against: 'front', along: 0.02, off: 0.02 },
    { thing: 'drinksCabinet', next: 0.03 },
    { thing: 'displayShelves', against: 'front', along: 0.2, off: 0.02 },
    { thing: 'cakeCounter', against: 'front', along: 0.12, off: 1.5 },
    { thing: 'menuBoard', against: 'front', anyway: true, along: 0.1, off: 0, up: 2.2, told: { panels: 4 } },
    {
      ...{ thing: 'footTable', told: { wide: 0.85, deep: 0.85, round: false, top: 0x9a7350 }, along: [0.5, 0.45], rows: [6, 4], beside: 0.9, aisle: 1.6, strewn: 0.1 },
      ...{ seats: ['shellChair', DARK_CHAIR], sides: 2, many: 1, askew: 0.6 },
      left: { many: 0.7, of: [['teaGlass'], ['paperCup'], ['plate'], ['napkinBox']] },
    },
    { thing: 'framedPicture', against: ['left', 'right'], along: 0.5, off: 0, up: 1.5, every: 4, flat: true },
    { thing: 'sortingBins', against: 'front', along: 0.95 },
  ]; // prettier-ignore

const GROUND = {
  ...{ cut: 'x', at: [LONG] },
  parts: [
    {
      ...{ cut: 'z', at: [-31.3, -FRONT] },
      parts: [
        { name: 'nook', sides: opens('canteen') },
        { cut: 'x', at: [18.1], parts: [{ name: 'study', use: 'studyHall', doors: [{ to: 'hall', wide: 1.6, leaves: 2, look: { panes: [1, 1] } }] }, HALL] },
        {
          ...{ cut: 'z', at: WALKS },
          parts: [
            {
              ...{ cut: 'x', at: [9.2, 18.1] },
              parts: [
                { cut: 'x', at: GROUND_LINES.slice(1, -1), parts: rooms({ lines: GROUND_LINES, window: -FRONT, walk: WALKS[0], to: 'walk', first: 1, seed: 7 }).map((room, i) => ({ ...room, name: `Z0${i + 1}` })) },
                { name: 'office', use: 'office', doors: ['walk'] },
                { name: 'lobby', sides: opens('walk') },
              ],
            },
            { name: 'walk' },
            core,
            { name: 'back' },
            {
              ...{ cut: 'x', at: [7, 11, 15, 19] },
              parts: [
                { name: 'laundry', use: 'laundry', doors: ['back'], ...WET, floor: { surface: 'paint', colour: 0x7d2d28, wear: 0.2 } },
                { name: 'store', use: 'store', doors: ['back'], sign: 'Depo' },
                wet('shower3', 'showerRoom', 'back'),
                wet('wc3', 'washroom', 'back'),
                { name: 'games', use: 'televisionRoom', doors: ['back'] },
              ],
            },
          ],
        },
      ],
    },
    { name: 'canteen', use: BILKA, serves: 'cafe', doors: [{ to: 'hall', at: [LONG, -22.4], wide: 1.8, leaves: 2, look: { panes: [1, 1] } }], sign: 'Bilka' },
  ],
}; // prettier-ignore

const STAIR = { area: [13.4, -9.75, 18.45, -5.85], up: '+x', turns: 1, wide: 1.7, rise: 0.165, surface: 'granite', colour: 0xc9c4b8 };

/** 76. Yurt with its rooms, for `readBuilding`. */
export const yurt76 = openShell(
  {
    ...shell,
    // no window where the bars stand against its ends
    fronts: [...shell.fronts, { near: [0, -FRONT / 2], windows: { ...shell.front.windows, at: [10.8, 13.75] } }, { near: [LONG, -FRONT / 2], windows: { ...shell.front.windows, at: [10.8, 13.75] } }],
  },
  Object.fromEntries([GROUND, ...[1, 2, 3, 4].map(floorOf)].map((told, floor) => [floor, { rooms: told, ...(floor < 4 && { stairs: [STAIR] }) }])),
  { style: residenceStyle({ floor: 0xd6cbb6, curtain: 0xf1efea, door: 0xe6dcc6, frame: 0xc0703c, skirting: 0x3d2a22 }) },
); // prettier-ignore
