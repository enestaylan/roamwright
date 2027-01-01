/**
 * What the insides of the dormitories are made of, colour by colour from the photographs of their rooms, corridors and kitchens.
 * @module
 */
import { residenceDressing } from 'roamwright/geometry/premises/residence-dressing.js';
import { HALL_BINS } from '../../bins.js';

/** What every use is called on its plate. */
export const CALLED = {
  ...{ sharedKitchen: 'Mutfak', eatingRoom: 'Yemek Odası', laundry: 'Çamaşırhane', showerRoom: 'Duş', washroom: 'WC' },
  ...{ studyHall: 'Etüt Salonu', televisionRoom: 'TV Salonu', office: 'Yurt Yönetimi' },
};

const RED_BROWN = 0x632d1e,
  CUPBOARDS = {
    kitchenCounter: { color: RED_BROWN, top: { color: 0xeae7d3 } },
    hungCupboards: { color: 0x954431 },
    ovenColumn: { color: RED_BROWN, ovens: { casing: RED_BROWN } },
  };
// The low, white tables in 78 have mostly red chairs, with blue ones among them (dorms/43 and 137).
const RED_CHAIR = { cloth: 0xac352c, wood: 0x9a9692 },
  STUDY_CHAIRS = [RED_CHAIR, RED_CHAIR, { cloth: 0x223064, wood: 0x9a9692 }];
const NOTICES = [
  'Sessizlik saatleri\n23.00 - 07.00',
  'Oda kontrolü\nPazartesi 10.00',
  'Satranç turnuvası\nCuma 19.00',
  'Kayıp eşya\nyurt yönetiminde',
];

/**
 * The style of one house.
 * @param {object} o @param {number} o.floor The tiles of its corridors. @param {number} o.curtain @param {number} o.door Its leaves. @param {number} o.frame Round its doors. @param {number} o.skirting
 * @returns {object} As `style` of a plan.
 */
export const residenceStyle = ({ floor, curtain, door, frame, skirting }) => ({
  called: CALLED,
  floor: { surface: 'flags', colour: floor, wear: 0.12, seed: 33 },
  wall: { surface: 'paint', colour: 0xece9e1, wear: 0.1, skirting: { colour: skirting, high: 0.09, surface: 'granite' }, casing: { wide: 0.07, out: 0.015, colour: frame } },
  ceiling: { surface: 'paint', colour: 0xf0efea },
  door: { color: door, handle: 'lever' },
  rail: { high: 1, colour: 0x3a3c3e, hand: 0x8a5a36 },
  lamps: { every: 3.4, size: 0.34, colour: 0xfff1dc },
  dressing: residenceDressing({ curtain, notices: NOTICES }),
  things: { ...HALL_BINS, ...CUPBOARDS },
}); // prettier-ignore

/** Red-brown cupboards on legs of steel, as both kitchens have them. */
export const KITCHEN = {
  floor: { surface: 'flags', colour: 0xe9e6df, wear: 0.15, seed: 33 },
  wall: { surface: 'paint', colour: 0xece9e1, wear: 0.1, dado: { high: 1.5, surface: 'tile', colour: 0xd9ccb4 } },
};

/** Tiles to over a man's height, where one washes. */
export const WET = { floor: { surface: 'flags', colour: 0xb9b6ae, wear: 0.15, seed: 20 }, wall: { surface: 'paint', colour: 0xefece4, dado: { high: 2.1, surface: 'tile', colour: 0xc9c8c4 } } }; // prettier-ignore

/** The finish of a room by what it is for. */
export const LOOKS = {
  studyHall: { style: { paddedChair: STUDY_CHAIRS } },
  sharedKitchen: KITCHEN,
  laundry: WET,
  washroom: { ...WET, sign: null },
  showerRoom: { ...WET, sign: null },
};

/** What the bedrooms of every dormitory have alike: no washing dries in them, for their windows are seen from outside. */
export const BEDROOMS = { dries: 0 };
