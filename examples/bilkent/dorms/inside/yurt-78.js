/**
 * The inside of 78. Yurt: a hall with white columns behind the door in the court, the study hall beside it, and in three wings bedrooms along two corridors, with what a floor
 * shares between them: kitchen and television on the first and third floor, places to study on the second and fourth.
 * @module
 */
import { groupedWindows } from 'roamwright/geometry/premises/panel-house.js';
import { bedroomsAlong, linesBetween, openShell } from 'roamwright/geometry/premises/residence-floor.js';
import { wallsOf } from 'roamwright/geometry/premises/shell-plan.js';
import { yurt78 as shell } from '../large.js';
import { KITCHEN, WET, residenceStyle } from './finishes.js';

const WOOD = 0xd4c9b6,
  // small salmon tiles over its worktops
  SALMON = { ...KITCHEN, wall: { ...KITCHEN.wall, dado: { ...KITCHEN.wall.dado, colour: 0xd6a98f } } },
  OPEN = 'open',
  ENTRANCE = [0, 6.4],
  EAST = Math.PI / 2;

// The middles of the windows of one of its walls, on the axis it runs along.
const windowsOf = (near, axis) => {
  const { outline } = shell,
    i = wallsOf(outline).findIndex(wall => Math.hypot(wall.near[0] - near[0], wall.near[1] - near[1]) < 1),
    [from, to] = [outline[i], outline[(i + 1) % outline.length]],
    long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return groupedWindows(long, i % 2 === 1, {}).map(({ at }) => from[axis] + ((to[axis] - from[axis]) * at) / long);
};
const NORTH = linesBetween(windowsOf([8.75, -30], 0), -15.6, 37.5),
  LAWN = linesBetween(windowsOf([22.2, -8.6], 0), 0, 44.4),
  BACK = linesBetween(windowsOf([-41.75, -8.8], 0), -55.4, -21),
  ROAD = linesBetween(windowsOf([-38.2, 12.7], 0), -55.4, -21),
  COURT = [-8.7, -4.2, 0.2, 4.55, 8.9, 14.4];

// three to a room, but where the house has its corner and a second window takes a wall
const CORNER = last => Array.from({ length: last + 1 }, (_, i) => (i < last ? 3 : 1)),
  inner = lines => lines.slice(1, -1),
  wet = (name, use, to, more) => ({ name, use, doors: [{ to, ...more }], sign: null, ...WET }),
  way = (name, sides) => ({ name, sides }),
  opens = (...names) => Object.fromEntries(names.map(name => [name, OPEN]));

/** @param {number} floor 0 to 4. @returns {object} Its rooms. */
function roomsOf(floor) {
  const hasKitchen = floor % 2 === 1,
    row = (along, lines, window, walk, to, first, ends, most) =>
      bedroomsAlong({ ...{ along, lines, window, walk, to, ends, most, wood: WOOD, seed: 78 + floor }, first: floor * 100 + 100 + first }),
    shared = (name, uses, to, more) => ({
      name,
      use: uses[hasKitchen ? 0 : 1],
      doors: [{ to, wide: 1, ...more }],
      ...(hasKitchen && uses[0] === 'sharedKitchen' ? SALMON : {}),
    }),
    // the wing along the lawn, its rooms to both sides and what is shared down its middle
    lawn = {
      ...{ cut: 'x', at: [-15.6] },
      parts: [
        {
          cut: 'z',
          at: [-21.5, -17.3, -13.05],
          parts: [
            shared('corner', ['eatingRoom', 'studyHall'], 'wayLink', { at: [-15.6, -22.6] }),
            ...row('z', [-21.5, -17.3, -13.05, -8.7], -20, -15.6, 'wayLink', 1).map((room, i) =>
              i < 2 ? room : { ...room, doors: [{ to: 'wayLinkEnd', wide: 0.9 }] },
            ),
          ],
        },
        {
          ...{ cut: 'z', at: [-14.3] },
          parts: [
            {
              ...{ cut: 'x', at: [37.5] },
              parts: [
                {
                  ...{ cut: 'z', at: [-24.9, -23.1, -16] },
                  parts: [
                    {
                      cut: 'x',
                      at: inner(NORTH),
                      parts: row('x', NORTH, -30, -24.9, 'wayNorth', 11, [0.075, 0.35], CORNER(NORTH.length - 2)),
                    },
                    way('wayNorth', opens('wayLink', 'wayCross')),
                    {
                      ...{ cut: 'x', at: [-13.8, -6, 0, 6, 12, 13.8, 21, 29] },
                      parts: [
                        way('wayLink', opens('wayLawn')),
                        wet('wc1', 'washroom', 'wayNorth'),
                        wet('shower1', 'showerRoom', 'wayNorth'),
                        { name: 'store1', use: 'store', doors: ['wayLawn'], sign: 'Depo' },
                        wet('wc2', 'washroom', 'wayLawn'),
                        way('wayCross', opens('wayLawn')),
                        wet('shower2', 'showerRoom', 'wayLawn'),
                        shared('kitchen2', ['sharedKitchen', 'studyHall'], 'wayNorth'),
                        { name: 'laundry', use: 'laundry', doors: ['wayNorth'], ...WET },
                      ],
                    },
                    way('wayLawn', opens('wayEast', 'wayCourt')),
                  ],
                },
                {
                  ...{ cut: 'z', at: [-21.4, -16] },
                  parts: [
                    { name: 'stairsEast', doors: [{ to: 'wayNorth', wide: 1.2 }] },
                    { name: 'lounge2', use: 'televisionRoom', doors: ['wayEast'] },
                    way('wayEast'),
                  ],
                },
              ],
            },
            {
              ...{ cut: 'x', at: [-13.8, -7.1, -5.3, ...LAWN.slice(0, -1)] },
              parts: [
                { name: 'wayLinkEnd', sides: opens('wayLawn') },
                wet('wc3', 'washroom', 'wayLawn'),
                way('wayMiddle', opens('wayLawn', 'wayCourt')),
                wet('shower3', 'showerRoom', 'wayMiddle'),
                ...bedroomsAlong({
                  along: 'x',
                  lines: LAWN,
                  window: -8.6,
                  walk: -14.3,
                  to: 'wayLawn',
                  ends: [0.075, 0.35],
                  most: CORNER(LAWN.length - 2),
                  first: floor * 100 + 131,
                  wood: WOOD,
                  seed: 78 + floor,
                }).map((room, i, all) =>
                  i < all.length - 1 ? room : { ...room, doors: [{ to: 'wayEast', wide: 0.9, at: [41.5, -14.3] }] },
                ),
              ],
            },
          ],
        },
      ],
    },
    road = {
      ...{ cut: 'x', at: [-59.3, -55.4] },
      parts: [
        {
          cut: 'z',
          at: [-1.45, 3.9],
          parts: [
            ...row('z', [-8.8, -1.45], -63.5, -59.3, 'wayRoad', 41).map(room => ({
              ...room,
              doors: [{ to: 'lobby', wide: 0.9, at: [-59.3, -2.4] }],
            })),
            ...row('z', [-1.45, 3.9], -63.5, -59.3, 'lobby', 42),
            { name: 'stairsWest', doors: [{ to: 'lobby', wide: 1.2, at: [-59.3, 4.9] }] },
          ],
        },
        {
          cut: 'z',
          at: [-3.7],
          parts: [
            ...row('x', [-59.3, -55.4], -8.8, -3.7, 'lobby', 43),
            { name: 'lobby', use: 'televisionRoom', sides: opens('wayBack', 'wayRoad') },
          ],
        },
        {
          ...{ cut: 'z', at: [-3.7, -1.9, 5.8, 7.6] },
          parts: [
            { cut: 'x', at: inner(BACK), parts: row('x', BACK, -8.8, -3.7, 'wayBack', 44) },
            way('wayBack', opens('wayFlat', 'wayTurn')),
            {
              ...{ cut: 'x', at: [-48, -42, -36, -34.2, -28] },
              parts: [
                wet('wc4', 'washroom', 'wayBack'),
                wet('shower4', 'showerRoom', 'wayRoad'),
                shared('quiet', ['sharedKitchen', 'studyHall'], 'wayRoad'),
                way('wayTurn', opens('wayRoad')),
                wet('wc5', 'washroom', 'wayBack'),
                { name: 'store2', use: 'store', doors: ['wayRoad'], sign: 'Depo' },
              ],
            },
            way('wayRoad', opens('wayHall')),
            { cut: 'x', at: inner(ROAD), parts: row('x', ROAD, 12.7, 7.6, 'wayRoad', 61, [0.35, 0.075]) },
          ],
        },
      ],
    },
    south = {
      ...{ cut: 'x', at: [-13] },
      parts: [
        { name: 'stairsSouth', doors: [{ to: 'lounge', wide: 1.2 }] },
        { name: 'lounge', use: 'televisionRoom', doors: [{ to: floor ? 'wayCourt' : 'hall', at: [-6.2, 14.4], wide: 1.2 }] },
      ],
    },
    upper = {
      ...{ cut: 'x', at: [-7.1, -5.3] },
      parts: [
        {
          ...{ cut: 'z', at: [-3.7, -1.9, 5.8, 7.6] },
          parts: [
            { cut: 'x', at: [-14], parts: [wet('wc6', 'washroom', 'wayFlat'), wet('shower5', 'showerRoom', 'wayFlat')] },
            way('wayFlat', opens('wayCourt')),
            {
              cut: 'x',
              at: [-13.5],
              parts: [
                { name: 'store3', use: 'store', doors: ['wayFlat'], sign: 'Depo' },
                { name: 'stairs', sides: opens('wayCourt') },
              ],
            },
            way('wayHall', opens('wayCourt')),
            shared('kitchen', ['sharedKitchen', 'studyHall'], 'wayHall'),
          ],
        },
        way('wayCourt'),
        { cut: 'z', at: inner(COURT), parts: row('z', COURT, 0, -5.3, 'wayCourt', 71, [0.25, 0.075], [3, 2, 3, 3, 3]) },
      ],
    },
    ground = {
      ...{ cut: 'z', at: [0.2] },
      parts: [
        {
          ...{ cut: 'x', at: [-7.1, -5.3] },
          parts: [
            {
              cut: 'z',
              at: [-3.7],
              parts: [
                { cut: 'x', at: [-14], parts: [wet('wc6', 'washroom', 'wayFlat'), wet('shower5', 'showerRoom', 'wayFlat')] },
                way('wayFlat', opens('hall', 'wayCourt')),
              ],
            },
            way('wayCourt', opens('hall')),
            { cut: 'z', at: [-4.2], parts: row('z', COURT.slice(0, 3), 0, -5.3, 'wayCourt', 71, [0.25, 0.075], [3, 2, 3, 3, 3]) },
          ],
        },
        {
          ...{ cut: 'x', at: [-13.5] },
          parts: [
            {
              cut: 'z',
              at: [5.8, 7.6],
              parts: [
                { name: 'office', use: 'office', doors: ['hall'] },
                way('wayHall', opens('hall')),
                {
                  name: 'study',
                  use: 'studyHall',
                  doors: [{ to: 'hall', wide: 1.6, leaves: 2, look: { panes: [1, 1] } }],
                  sides: { hall: 'glass' },
                },
              ],
            },
            HALL,
          ],
        },
      ],
    },
    court = { cut: 'z', at: [14.4], parts: [floor ? upper : ground, south] };
  return { line: [[-20, -8.8], [0, -8.6]], parts: [lawn, { cut: 'x', at: [-21], parts: [road, court] }] }; // prettier-ignore
}

const HALL = {
  name: 'hall',
  doors: [{ at: ENTRANCE, wide: 1.9, high: 2.15, leaves: 2, name: 'main', glazed: { wide: 4.4, high: 2.6, across: [0.9, 2, 0.9], up: [2.2, 0.4], frame: 0xf1efe9 }, look: { panes: [1, 1], handle: 'pull', color: 0xf1efe9 } }],
  floor: { surface: 'flags', colour: 0xb8ada0, wear: 0.12, seed: 33, turn: Math.PI / 4, inlays: [{ line: [[-7.6, 1.4], [-1.4, 1.4], [-1.4, 13], [-7.6, 13], [-7.6, 1.4]], wide: 0.33, surface: 'granite', colour: 0x7a5a43 }] },
  columns: { at: [[-4.6, 3.4], [-4.6, 11.4], [-9.4, 11.4]], wide: 0.45, surface: 'paint', colour: 0xefede7 },
  lamps: { every: 2.6, size: 0.18, colour: 0xfff1dc },
  things: [
    { thing: 'receptionDesk', wide: 2.8, places: [[-6.8, 12.9, Math.PI]] },
    { thing: 'swivelChair', places: [[-6.8, 13.7, Math.PI]] },
    { thing: 'sofa', places: [[-0.95, 1.9, -EAST], [-3.2, 0.85, 0]] },
    { thing: 'footTable', wide: 0.9, deep: 0.6, high: 0.42, places: [[-2.7, 2.1, 0]] },
    { thing: 'pottedPlant', places: [[-0.8, 13.6, 0], [-0.8, 3.5, 0]] },
    { thing: 'doormat', wide: 2, deep: 1.4, cloth: 0x55302f, places: [[-1.3, 6.4, EAST]] },
    { thing: 'noticeBoard', wide: 1.6, high: 1, y: 1.1, places: [[-3.4, 14.32, Math.PI]] },
  ],
}; // prettier-ignore

const STAIRS = [
    { area: [-13.3, 2.5, -8.9, 5.7], up: '-x', turns: 1, wide: 1.45 },
    { area: [39.2, -25.9, 44, -22.7], up: '+x', turns: 1, wide: 1.45 },
    { area: [-63.1, 4.95, -60.4, 8.72], up: '+z', turns: 1, wide: 1.25, rise: 0.18 },
    { area: [-17.72, 14.5, -14, 17.3], up: '-x', turns: 1, wide: 1.25, rise: 0.18 },
  ].map(stair => ({ rise: 0.17, surface: 'granite', colour: 0xc9c4b8, ...stair })),
  FLOORS = [0, 1, 2, 3, 4];

/** 78. Yurt with its rooms, for `readBuilding`. */
export const yurt78 = openShell(
  shell,
  Object.fromEntries(FLOORS.map(floor => [floor, { rooms: roomsOf(floor), ...(floor < 4 && { stairs: STAIRS }) }])),
  {
    style: residenceStyle({ floor: 0xcfc6b6, curtain: 0xa2413c, door: 0xe4d9c0, frame: 0xb46a3c, skirting: 0x5a4034 }),
  },
);
