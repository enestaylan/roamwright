/**
 * The run of advertisements on İhsan Doğramacı Bulvarı. Northbound, the offer is on the left and the name on the right.
 * The backs and the limits between the three runs are estimates. Only the lettering clear from the road is included.
 * @module
 */
import { fitMastAntenna, hangMastBanners } from 'roamwright/geometry/towns/mast-fittings.js';
import { avenueLamps } from '../center/roadside.js';

const paper = 0xeeeede,
  green = 0x19423e,
  silver = 0xb8bfb4,
  gold = 0xb39856,
  navy = 0x192536,
  yellow = 0xe8ce28,
  red = 0xa12924;

const natura = {
  left: {
    ground: paper,
    words: [
      { text: 'natura', at: 0.7, high: 0.135, colour: green, pen: 0.12 },
      { text: '%30', at: 0.55, high: 0.21, colour: navy },
      { text: '20 Ay', at: 0.42, high: 0.18, colour: navy, pen: 0.13 },
    ],
    bands: [{ from: 0.66, to: 0.68, colour: gold }],
    shapes: [
      { disc: [0.5, 0.87, 0.17], colour: green },
      { disc: [0.48, 0.21, 0.37], colour: green },
      { disc: [0.48, 0.21, 0.21], colour: paper, over: 1 },
      { disc: [0.73, 0.24, 0.13], colour: red, over: 2 },
    ],
  },
  right: {
    ground: 0x315a55,
    words: [{ text: 'NATURA DÜNYASI', upward: true, x: 0.78, at: 0.54, high: 0.18, colour: paper, pen: 0.1 }],
    shapes: [
      { disc: [0.3, 0.5, 0.15], colour: paper },
      { disc: [0.3, 0.5, 0.115], colour: green, over: 1 },
    ],
  },
};

const senkron = {
  left: {
    ground: green,
    bands: [
      { from: 0.79, to: 0.8, colour: silver },
      { from: 0.2, to: 0.21, colour: silver },
    ],
    words: [
      { text: '18', at: 0.56, high: 0.41, colour: paper, pen: 0.1 },
      { text: 'AY', at: 0.44, high: 0.13, colour: paper, pen: 0.13 },
    ],
  },
  right: {
    ground: green,
    bands: [{ from: 0.17, to: 0.185, colour: silver }],
    words: [
      { text: 'SENKRON', upward: true, at: 0.62, high: 0.25, colour: paper, pen: 0.115 },
      { text: 'BEYTEPE', upward: true, at: 0.62, x: 0.8, high: 0.08, colour: silver, pen: 0.14 },
    ],
  },
};

const sale = {
  ground: yellow,
  bands: [
    { from: 0, to: 0.18, colour: paper },
    { from: 0.68, to: 0.75, slant: 0.06, colour: navy },
  ],
  shapes: [{ disc: [0.72, 0.1, 0.125], colour: red }],
};
const instalments = {
  left: {
    ...sale,
    shapes: [
      ...sale.shapes,
      {
        points: [
          [0.27, 0.22],
          [0.73, 0.22],
          [0.73, 0.59],
          [0.27, 0.59],
        ],
        colour: navy,
      },
      { disc: [0.5, 0.4, 0.1], colour: silver, over: 1 },
    ],
  },
  right: {
    ...sale,
    words: [
      { text: '15', at: 0.37, high: 0.59, colour: navy, pen: 0.265 },
      { text: 'TAKSİT', at: 0.26, high: 0.14, colour: navy },
    ],
  },
};

/**
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces Metalwork of the eastern walk.
 * @param {Function} bareAt Same grade as the lamps, before kerbs.
 * @returns {object[]} Solids above the median.
 */
export function fitBoulevardMasts(faces, bareAt) {
  const solids = [];
  for (const post of avenueLamps(bareAt)) {
    if (!post.bow) continue;
    const { z } = post;
    if (Math.abs(z + 382) < 10) solids.push(fitMastAntenna(faces, post));
    else {
      const pair = Math.abs(z + 758) < 10 ? natura : z > -550 && z < -410 ? senkron : z > -360 && z < -210 ? instalments : null;
      if (pair) solids.push(hangMastBanners(faces, post, pair));
    }
  }
  return solids;
}
