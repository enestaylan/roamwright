/**
 * The second roof the map draws at FF (OpenStreetMap way 222190638): a quarter of a round in the lee of its two wings, white square columns under red tiles. Here it is the coffee
 * house's terrace: one comes out by the door in its south wall, over a landing that bridges the way along the house, and on to the round; its outer side is glazed in teal frames.
 * In the plan's frame of `../buildings/ff.js`. Known: the roof's outline, its colour, the square columns. Guessed: that one reaches it from the coffee house, and what stands on it.
 * @module
 */
import { cafeTables } from 'roamwright/geometry/rooms/cafe-tables.js';
import { roundLoggia, roundPoint } from 'roamwright/geometry/premises/round-loggia.js';

const FLOOR = 0.12, // a doorstep over the ground floor, and over the highest of the lawn
  TEAL = 0x2f7f7d,
  WHITE = { surface: 'paint', colour: 0xeae7de },
  FLAGS = { surface: 'flags', colour: 0xa39a8b },
  PAVED = { foundation: true, ...FLAGS },
  RAIL = { colour: 0x2f6b4a, high: 1 },
  ROUND = { at: [11.2, 28.4], from: 0, sweep: Math.PI / 2 };

const { decks, porches } = roundLoggia(ROUND, {
  balcony: { inner: 6, outer: 17, y: FLOOR, thick: 3.2, ...PAVED, rail: RAIL },
  roof: {
    inner: 5.6,
    outer: 17.4,
    under: 3.3,
    thick: 0.3,
    slope: 0.2,
    surface: 'pantiles',
    colour: 0xa4553c,
    ceiling: { surface: 'wood', colour: 0xb08a5c, wear: 0.2 },
  },
  columns: [
    { radius: 6.5, many: 4, foot: FLOOR, broad: 0.34, round: false, ...WHITE },
    { radius: 16.6, many: 7, foot: FLOOR, broad: 0.34, round: false, ...WHITE },
  ],
});

// The coffee house's tables on it, each `[metres from the middle of the round, share of its sweep]`.
const TABLES = [
  [8.6, 0.2], [8.4, 0.48], [8.6, 0.78], [11.4, 0.13], [11.6, 0.33], [11.3, 0.55], [11.6, 0.75], [11.4, 0.92], [14.3, 0.1], [14.4, 0.24], [14.2, 0.4], [14.5, 0.55], [14.3, 0.7], [14.4, 0.85],
]; // prettier-ignore

/** What it adds to the `around` of the house. */
export const terrace = {
  porches,
  decks: [
    ...decks,
    // the landing before the coffee house's door, over the way along the house
    {
      outline: [[13.6, 23.6], [13.6, 26], [17.2, 28.4], [22, 28.4], [22, 23.6]], // prettier-ignore
      ...{ y: FLOOR, thick: 0.22, ...FLAGS, rail: RAIL },
      open: [[18, 23.6], [19.6, 28.4]], // prettier-ignore
    },
    // the kerbs of its two straight ends: a rail beside the way, and open to the path at the other
    { outline: [[22, 28], [22, 28.4], [28.2, 28.4], [28.2, 28]], y: FLOOR, thick: 3.2, ...PAVED, rail: RAIL, open: [[25, 28.4], [22, 28.2]] }, // prettier-ignore
    { outline: [[10.8, 34.4], [10.8, 41.6], [11.2, 41.6], [11.2, 34.4]], y: FLOOR, thick: 3.2, ...PAVED, rail: RAIL, open: [[11.2, 38], [11, 41.6]] }, // prettier-ignore
  ],
  things: [
    {
      thing: 'glazedEntrance',
      front: { wide: 13.6, high: 3.15, across: 10, up: [0.8, 1.6, 0.75], blind: [0], radius: 15.9, doors: [] },
      ...{ color: TEAL, y: FLOOR },
      places: [[...roundPoint(ROUND, 15.9, 0.7), Math.PI / 2 - 0.7 * ROUND.sweep]],
    },
    ...cafeTables({
      places: TABLES.map(at => roundPoint(ROUND, ...at)),
      ...{ y: FLOOR, paints: [0xc8452f, 0xe0b13a, 0x3f7f8c, 0x5c8a4a], seed: 5 },
      bears: [['paperCup', 0.7], ['teaGlass', 0.6], ['laptop', 0.15]], // prettier-ignore
    }),
    { thing: 'pottedPlant', wide: 0.6, y: FLOOR, places: [[22.6, 29.2, 0], [27.2, 29.2, 1], [12, 44.4, 2], [14.4, 26, 1]] }, // prettier-ignore
    { thing: 'shadeLamp', y: 3.1, places: [0.12, 0.3, 0.5, 0.7, 0.88].map(share => [...roundPoint(ROUND, 11.5, share), 0]) },
    { thing: 'sortingBins', y: FLOOR, places: [[21.6, 24.2, -Math.PI / 2]] },
  ],
};
