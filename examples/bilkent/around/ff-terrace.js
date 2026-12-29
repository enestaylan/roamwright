/**
 * The second roof the map draws at FF (OpenStreetMap way 222190638): a quarter of a round in the lee of its two wings, white square columns under red tiles. Here it is the coffee
 * house's terrace: one comes out by the door in its south wall, over a landing that bridges the way along the house, and on to the round; its outer side is glazed in teal frames.
 * In the plan's frame of `../buildings/ff.js`. Known: the roof's outline, its colour, the square columns. Guessed: that one reaches it from the coffee house, and what stands on it.
 * @module
 */
import { roundLoggia, roundPoint } from 'roamwright/geometry/premises/round-loggia.js';

const FLOOR = 0.12, // a doorstep over the ground floor, and over the highest of the lawn
  TEAL = 0x2f7f7d,
  WHITE = { surface: 'paint', colour: 0xeae7de },
  PAVED = { surface: 'flags', colour: 0xa39a8b },
  RAIL = { colour: 0x2f6b4a, high: 1 },
  ROUND = { at: [11.2, 28.4], from: 0, sweep: Math.PI / 2, pieces: 9 };

const { decks, porches } = roundLoggia(ROUND, {
  balcony: { inner: 6, outer: 17, y: FLOOR, thick: 3, ...PAVED, rail: RAIL },
  roof: { inner: 5.6, outer: 17.4, under: 3.3, thick: 0.3, slope: 0.2, surface: 'pantiles', colour: 0xa4553c },
  columns: [
    { radius: 6.5, many: 4, foot: FLOOR, broad: 0.34, round: false, ...WHITE },
    { radius: 16.6, many: 7, foot: FLOOR, broad: 0.34, round: false, ...WHITE },
  ],
});

// A table with its chairs at each of these: how far from the middle of the round, and how far along it.
const TABLES = [
    [8.6, 0.2], [8.4, 0.48], [8.6, 0.78], [11.4, 0.13], [11.6, 0.33], [11.3, 0.55], [11.6, 0.75], [11.4, 0.92], [14.3, 0.1], [14.4, 0.24], [14.2, 0.4], [14.5, 0.55], [14.3, 0.7], [14.4, 0.85],
  ], // prettier-ignore
  PAINTS = [0xc8452f, 0xe0b13a, 0x3f7f8c, 0x5c8a4a],
  seated = (radius, share, i) =>
    [0, 1, 2, 3]
      .filter(k => k < 2 || (i + k) % 3)
      .map(k => {
        const turn = i * 0.7 + (k * Math.PI) / 2,
          [x, z] = roundPoint(ROUND, radius, share);
        return { paint: PAINTS[(i + k) % 4], place: [x - Math.sin(turn) * 0.62, z - Math.cos(turn) * 0.62, turn + ((i * k) % 3) * 0.12] };
      }),
  chairs = TABLES.flatMap(([radius, share], i) => seated(radius, share, i)),
  onTable = (n, dx = 0, dz = 0) => {
    const [x, z] = roundPoint(ROUND, ...TABLES[n]);
    return [x + dx, z + dz, n];
  };

/** What it adds to the `around` of the house. */
export const terrace = {
  porches,
  decks: [
    ...decks,
    // the landing before the coffee house's door, over the way along the house
    {
      outline: [[13.6, 23.6], [13.6, 26], [17.2, 28.4], [22, 28.4], [22, 23.6]], // prettier-ignore
      ...{ y: FLOOR, thick: 0.3, ...PAVED, rail: RAIL },
      open: [[18, 23.6], [19.6, 28.4]], // prettier-ignore
    },
    // the kerbs of its two straight ends: a rail beside the way, and open to the path at the other
    { outline: [[22, 28], [22, 28.4], [28.2, 28.4], [28.2, 28]], y: FLOOR, thick: 3, ...PAVED, rail: RAIL, open: [[25, 28.4], [22, 28.2]] }, // prettier-ignore
    { outline: [[10.8, 34.4], [10.8, 41.6], [11.2, 41.6], [11.2, 34.4]], y: FLOOR, thick: 3, ...PAVED, rail: RAIL, open: [[11.2, 38], [11, 41.6]] }, // prettier-ignore
  ],
  things: [
    {
      thing: 'glazedEntrance',
      front: { wide: 13.6, high: 3.18, across: 10, up: [0.8, 1.6, 0.78], blind: [0], radius: 15.9, doors: [] },
      ...{ color: TEAL, y: FLOOR },
      places: [[...roundPoint(ROUND, 15.9, 0.7), Math.PI / 2 - 0.7 * ROUND.sweep]],
    },
    { thing: 'roundTable', wide: 0.8, y: FLOOR, places: TABLES.map(at => roundPoint(ROUND, ...at)) },
    ...PAINTS.map(paint => ({
      thing: 'chair',
      ...{ wood: paint, y: FLOOR },
      places: chairs.filter(each => each.paint === paint).map(({ place }) => place),
    })),
    {
      thing: 'paperCup',
      y: FLOOR + 0.76,
      places: [onTable(0, 0.15, 0.1), onTable(3, -0.2, 0), onTable(5, 0.1, -0.18), onTable(9), onTable(12, 0.2, 0.1)],
    },
    {
      thing: 'teaGlass',
      y: FLOOR + 0.76,
      places: [onTable(1), onTable(1, 0.22, -0.1), onTable(6, -0.1, 0.2), onTable(10, 0.18, 0), onTable(13)],
    },
    { thing: 'laptop', y: FLOOR + 0.76, places: [onTable(4), onTable(8)] },
    { thing: 'pottedPlant', wide: 0.6, y: FLOOR, places: [[22.6, 29.2, 0], [27.2, 29.2, 1], [12, 44.4, 2], [14.4, 26, 1]] }, // prettier-ignore
    { thing: 'shadeLamp', y: 3.1, places: [0.12, 0.3, 0.5, 0.7, 0.88].map(share => [...roundPoint(ROUND, 11.5, share), 0]) },
    { thing: 'sortingBins', y: FLOOR, places: [[21.6, 24.2, -Math.PI / 2]] },
  ],
};
