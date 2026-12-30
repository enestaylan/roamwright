/**
 * What stands in the pond below Bilkent Park: the red-brown deck on posts at the end of its footbridge, the two white huts before it, and the reeds at the eastern shore. From the satellite's
 * picture; how high the rails are is a guess.
 * @module
 */
import { mappedReeds } from 'roamwright/geometry/plants/shore-reeds.js';
import { landingDeck } from 'roamwright/geometry/towns/landing-deck.js';
import { bareLand } from '../levels.js';
import { BRIDGE, shoreLine } from './pond.js';

const LANDING = {
  approach: 43,
  broad: 3.4,
  length: 13,
  width: 16.4,
  centre: 45,
  floor: -67.2,
  bed: -70.5,
  openings: [
    [
      [47, 53],
      [-6, -3.4],
    ],
    [
      [47.6, 51.6],
      [-1, 1.2],
    ],
    [
      [47, 53],
      [3.4, 6],
    ],
  ],
  piles: [-7.6, -2.4, 2.4, 7.6],
  huts: [
    { along: -13, out: -5.4 },
    { along: -11.6, out: 4.6 },
  ],
  timber: 0x9c6450,
};

/** The landing in Bilkent Göleti, its bridge and the two white huts at the shore. */
export const pondDeck = () => landingDeck({ ...BRIDGE, ...LANDING, heightAt: bareLand });

// Where the shore bears reeds, by circles over it: brown for most of the year at the inlet in the east, thin along the dam.
const BEDS = [
  { x: 778, z: -940, radius: 26, every: 1.15 },
  { x: 780, z: -905, radius: 24, every: 1.15 },
  { x: 782, z: -865, radius: 16, every: 1.5 },
  { x: 700, z: -925, radius: 30, every: 3.2 },
  { x: 800, z: -700, radius: 24, every: 2.4 },
];
/** The reed clumps along the dam and inlet, their feet just below water or soil. */
export const pondReeds = () => mappedReeds(shoreLine(), BEDS, { seed: 67, wet: -68.3, heightAt: bareLand });
