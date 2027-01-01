/**
 * The crescent shared by 69 and 70. The dining room looks over the arcade as in dorms/81 and 83.
 * The counter follows dorms/82. Behind it the kitchen, scullery and service rooms are inferred.
 * @module
 */
import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
import { canteen as shell } from '../superior.js';
import { residenceStyle } from './finishes.js';

const GLASS = { panes: [1, 1], color: 0x4a3426, handle: 'pull' };
const LOW = shell.storeys[1].rooms.doors[0].at,
  HIGH = shell.storeys[2].rooms.doors[0].at;
const HALL = {
  name: 'hall',
  doors: [
    { name: 'main', at: LOW, wide: 1.9, leaves: 2, high: 2.15, look: GLASS },
    { name: 'residence', at: [6.34,-6.29], wide: 1.96, high: 2.3, kind: 'open' },
  ],
  things: [
    { thing: 'sofa', places: [[10.5,-4.5,-Math.PI/2]] },
    { thing: 'pottedPlant', places: [[10.5,-5.95,0]] },
    { thing: 'paddedBench', places: [[8.55,-7.65,-Math.PI/4]] },
  ],
}; // prettier-ignore
const LOWER = {
  cut: 'x', at: [17.015],
  parts: [
    HALL, { cut: 'z', at: [-12.5,-6.2],
      parts: [
        { name: 'stores', use: 'store', doors: ['service'] },
        { name: 'service', use: 'meetingRoom', doors: [{ to: 'hall', wide: 1.2, at: [17.015, -7.02] }] },
        { name: 'quiet', use: 'studyHall', doors: [{ to: 'hall', wide: 1.5, leaves: 2, look: GLASS }] },
      ] },
  ],
}; // prettier-ignore
const DINING = [
  { thing: 'footTable', told: { wide: 1.2, deep: 0.83, round: false, top: 0x472921 },
    along: [0.5,0.42], rows: [10,6], beside: 1.1, aisle: 1.3,
    seats: ['shellChair', { shell: 0xdcc6a3 }], sides: 2, many: 2, askew: 0.45,
    left: { many: 1.3, of: [['teaGlass'],['napkinBox'],['plate'],['mug']] } },
  { thing: 'paddedBench', against: 'left', along: 0.5 },
  { thing: 'pottedPlant', against: 'right', along: 0.12 },
]; // prettier-ignore
// Short cream drums on long cords above the brick counter in dorms/82.
const DRUMS = {
  thing: 'shadeLamp', shape: 'drum', color: 0xf0d9a3, wide: 0.26, high: 0.43, drop: 1.75, y: 4.6, diffuser: true,
  places: [[19,-11], [22.8,-11], [25.4,-11], [28.3,-11], [31.8,-11]],
}; // prettier-ignore
const UPPER = {
  cut: 'z', at: [-15.6,-7.6],
  parts: [
    { cut: 'x', at: [23.8],
      parts: [
        { name: 'scullery', use: 'scullery', doors: ['kitchen'] },
        { name: 'kitchen', use: 'kitchen', doors: [{ to: 'counter', wide: 1.3, at: [27,-15.6] }] },
      ] },
    { cut: 'x', at: [17.015],
      parts: [
        { name: 'landing', opens: ['dining','counter'] },
        { name: 'counter', wall: { surface: 'brick', colour: 0x884c36, wear: 0.35 }, use: 'servery', opens: ['dining'], things: [DRUMS, { thing: 'drinksCabinet', places: [[19,-14.8,0]] }, { thing: 'cakeCounter', places: [[19,-12,0]] }] },
      ] },
    { name: 'dining', wall: { skirting: null }, use: DINING, serves: 'cafe',
      doors: [{ name: 'upper', at: HIGH, wide: 1.8, high: 2.2, leaves: 2, look: GLASS, glazed: { wide: 2.6, high: 2.7, frame: GLASS.color, across: [0.4,1.8,0.4], up: [2.2,0.5] } }] },
  ],
}; // prettier-ignore
const STYLE = residenceStyle({ floor: 0xa67554, curtain: 0xf3e7ce, door: 0x663d2d, frame: 0x482f22, skirting: 0x462c24 });

/** The two public entrances, the lower hall through to 69 and the upper restaurant. */
export const canteen = residenceHouse(shell, {
  floors: [LOWER, UPPER],
  stairs: [{ area: [13.2, -12.55, 16.6, -7.85], up: '-z', turns: 1, rise: 0.17, wide: 1.5, surface: 'granite', colour: 0xb9b29f }],
  more: { style: { ...STYLE, floor: { ...STYLE.floor, surface: 'tile' } } },
});
