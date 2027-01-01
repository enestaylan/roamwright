/**
 * The shops of Bilkent Center by the walk they stand at, under the names they have there, off the photographs and the centre's own lists: what each sells and how it looks. Which stands where is read off the
 * photographs for the market, the fashion house by the food court, the coffee bar at the coloured gable and the names over the striped walk; for the others it is a guess.
 *
 * @module
 */
import { cooksWall } from 'roamwright/geometry/rooms/dining-rooms.js';
import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';
import { MALL_USES } from 'roamwright/geometry/rooms/mall-uses.js';
import { GLASS_ROOMS } from './dining.js';
import { STATION_ROOMS } from './dining-station.js';
import { paint, wood } from './dining-kit.js';
import { inset } from './shop-kit.js';
import { SHOP_ROOMS } from './shop-rooms.js';
import { WALK_ROOMS } from './shop-rooms-north.js';

const tile = colour => ({ surface: 'tile', colour });

const CASE = { of: 'wood', color: 0x9a6236, topOf: 'stone', top: 0xd8cbb4 },
  serving = {
    plainCounter: { case: CASE },
    coldCounter: { case: CASE },
    warmCounter: { case: CASE, lamps: { color: 0xa8602c, glow: 0xffb45c, dome: 0.2 } },
  };

/** South of the glazed street, from the west: before the lower way in, between the two, after the gable. */
export const STREET_SOUTH = [
  [
    SHOP_ROOMS.watsons,
    {
      sign: 'SİMİT CENTER',
      use: 'foodCounter',
      style: serving,
      door: 5.2,
      browColor: 0x7a4a1c,
      floor: tile(0xd8c8a8),
      wall: tile(0xdccfb8),
      lamps: inset(2.4, 1.05, 0xffe2bc),
    },
  ],
  [SHOP_ROOMS.ipekyol, SHOP_ROOMS.desa],
  [SHOP_ROOMS.bookshop, SHOP_ROOMS.atasun, SHOP_ROOMS.toyzz],
  [SHOP_ROOMS.turkcell, SHOP_ROOMS.bodyShop],
  [SHOP_ROOMS.tepeHome, SHOP_ROOMS.yatas],
];

/** North of it, past the market. */
export const STREET_NORTH = [
  [{ name: 'linkWest', wide: 7.2, passage: ['passWest'] }, SHOP_ROOMS.chakra, SHOP_ROOMS.avva],
  [
    SHOP_ROOMS.saat,
    {
      sign: 'COFFEEMANIA',
      use: 'cafe',
      wide: 12,
      browColor: 0x4a3626,
      style: { tubChair: { cloth: 0x3f4d48 }, roundTable: { wood: 0x6a4a34 } },
      floor: wood(0x8a6a4a),
      wall: paint(0xb9aa92),
      lamps: inset(2.4, 1.05, 0xffe6c4),
    },
    { name: 'linkEast', wide: 9, passage: ['passEast'] },
    SHOP_ROOMS.samsung,
  ],
];

/** The striped walk in the north-east, some twenty shops. */
export const NEW_WALK = {
  back: [
    [WALK_ROOMS.mavi, WALK_ROOMS.mion],
    [WALK_ROOMS.hane, WALK_ROOMS.gozgrup, WALK_ROOMS.penti],
    [WALK_ROOMS.koctas, WALK_ROOMS.roman],
  ],
  front: [
    [{ name: 'passWest', wide: 7, passage: ['linkWest'] }, WALK_ROOMS.flormar, WALK_ROOMS.yvesRocher],
    [{ sign: 'KAHVE DÜNYASI', use: 'cafe', wide: 18, browColor: 0x5a3a24, style: { tubChair: { cloth: 0x8a3a24 } }, floor: tile(0xc9b79c), wall: paint(0xd8c8a8), lamps: inset(2.4, 1.05, 0xffe6c4) }, { name: 'passEast', wide: 9, passage: ['linkEast'] }, WALK_ROOMS.supplementler], // prettier-ignore
    [WALK_ROOMS.woowBaby, WALK_ROOMS.siemens, WALK_ROOMS.bgStore],
  ],
};

/** The white boxes with names that hang in a row where one comes into that walk: what each says and its colour. */
export const BRANDS = [
  ['PLUS', 0xc8302c],
  ['HANE', 0x5a7a2c],
  ['Penti', 0xc8203c],
  ['mion', 0x1c1c1e],
  ['supplementler', 0x24507a],
  ['TOYZZ SHOP', 0xd8901c],
  ['woow baby', 0xb86a6a],
];

/** By the second walk, whose southern rooms look out on the court: the first beside the travelators, the last at the coloured gable. */
export const GLASS_WALK = [SHOP_ROOMS.bind, ...['mickeys', 'bigChefs', 'arabica'].map(name => GLASS_ROOMS[name].shop)];

// What `foodCounter` has at its front and sides: the cooks have a wall of their own behind them, before the windows.
// Their fronts are of wood under a pale stone top, and copper lamps glow over what is kept warm.
const COUNTER = { use: MALL_USES.foodCounter.filter(({ against }) => against !== 'back'), floor: tile(0xa89a84), wall: tile(0xdccfb8), door: 4.6, brow: 0.8, lamps: inset(2.2, 1.05, 0xffe2bc),
    style: serving }, // prettier-ignore
  COOKS = cooksWall({ at: [2.5, 5.1], wide: 4.8, high: 4.18, color: 0xdccfb8 });

// The food court's names and their colours, from its northern end.
const COURT = [
  ['BURGER KING', 0x7a3a1c],
  ['KFC', 0xb3262b],
  ['ARBY’S', 0x9a2a24],
  ['SUBWAY', 0x2f7a3a],
  ['PİTTE', 0xc87a1c],
  ['ZEYNEL ÇİLLİ', 0x8a5a1c],
];
/** The counters of the food court, "FASTFOOD LEZZETLERİ". */
export const FOOD = COURT.map(([sign, browColor], i) => ({ ...COUNTER, sign, browColor, room: { things: fromFront({ area: [0, 80 + 5 * i, 8, 85 + 5 * i], towards: '-x' }, COOKS) } })); // prettier-ignore

/** The restaurants of Bilkent Station along the water, north and south of it from the court to the cinema. */
export const STATION = {
  north: [
    ...['butcha', 'kafesFirin'].map(name => STATION_ROOMS[name].shop),
    { name: 'toStation2', wide: 8, passage: ['toStation1'] },
    ...['pizza', 'cozinha', 'keffce'].map(name => STATION_ROOMS[name].shop),
  ],
  south: ['midpoint', 'deliYengec', 'sencam', 'cakeMe'].map(name => STATION_ROOMS[name].shop),
};
