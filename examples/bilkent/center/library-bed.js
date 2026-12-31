/**
 * The reservation widens below the library. In the recent view from across the road young trees stand in gravel
 * on both sides of the crossing. The extent uphill, species and the runs of black hose are estimates.
 * @module
 */
import { dripLines, stakeTree } from 'roamwright/geometry/towns/tree-care.js';

// Extend under the asphalt so the kerbs cut both curves and the rounded end. The crossing is laid last.
export const LIBRARY_BED = {
  surface: 'gravel',
  group: 'paving',
  colour: 0x6d5230,
  wear: 0.68,
  seed: 15,
  kerbColour: 0xaca08a,
  kerbNose: 0.022,
  points: [
    [-12, -152],
    [-6, -152],
    [-6, -114],
    [-10, -99],
    [-15, -89],
    [-22, -89],
    [-27, -96],
    [-18, -115],
    [-14, -132],
  ],
};

/** The dark walk through it, level with the road from one crossing to the other. */
export const LIBRARY_PASSAGE = { from: [-18.1, -111.8], to: [-9.7, -109.5], width: 3.4 };

// The row turns with the road. Turn the stays between the laterals and leave the mast at the bend on its own.
export const SAPLINGS = [
  [-9.21,-149.75,0.94,0.3],[-9.38,-145.68,1.01,1.6],[-9.54,-141.33,0.9,2.6],[-9.86,-137.14,0.96,4.8],
  [-9.92,-132.8,1.01,5.14],[-10.6,-128.48,1.05,6.7],[-11.2,-122.6,1.09,7.2],[-12.64,-116.41,0.92,9.49],
  [-15.37,-107.1,1.02,12.89],[-16.32,-104.2,0.96,15.25],[-17.7,-100.53,1.05,16.2],[-19.51,-96.41,0.98,17.5],
].map(([x,z,size,turn])=>({x,z,size,kind:'youngPoplar',turn})); // prettier-ignore

const HOSE = { buried: 1, radius: 0.015, colour: 0x40372c },
  STAYS = { trunk: 0.048, wood: 0xdcc18d };

// The laterals stop short of the kerbs and start again beyond the dark path.
const WATER = [
  {
    from: [
      [-9.72, -151.6],
      [-8.52, -151.6],
    ],
    to: [
      [-10.04, -142.1],
      [-8.73, -142.1],
    ],
  },
  {
    from: [
      [-10.1, -141.5],
      [-8.73, -141.5],
    ],
    to: [
      [-10.96, -135.8],
      [-8.83, -135.6],
    ],
  },
  {
    from: [
      [-11.06, -135.2],
      [-8.84, -135],
    ],
    to: [
      [-11.96, -129.96],
      [-8.93, -129.66],
    ],
  },
  {
    apart: 0.59,
    from: [
      [-12.08, -129.38],
      [-8.95, -129.08],
    ],
    to: [
      [-14.52, -119.9],
      [-9.35, -119.9],
    ],
  },
  {
    from: [
      [-14.67, -119.32],
      [-9.39, -119.32],
    ],
    to: [
      [-16.43, -114.2],
      [-10.11, -114.2],
    ],
  },
  {
    from: [
      [-19.32, -106.9],
      [-11.55, -106.9],
    ],
    to: [
      [-23.3, -98.8],
      [-13.84, -98.8],
    ],
  },
  {
    from: [
      [-23.45, -98.2],
      [-14.1, -98.2],
    ],
    to: [
      [-23.77, -96.05],
      [-14.88, -96.05],
    ],
  },
  {
    from: [
      [-23.56, -95.46],
      [-15.1, -95.46],
    ],
    to: [
      [-20.65, -92.62],
      [-16.98, -92.62],
    ],
  },
];

/**
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces Street furniture.
 * @param {Function} groundAt Surface of the gravel.
 * @returns {object[]} Solids around the stays.
 */
export function tendLibraryBed(faces, groundAt) {
  for (const [i, bed] of WATER.entries()) dripLines(faces, groundAt, { ...bed, ...HOSE, seed: 37 + i });
  return SAPLINGS.map(tree => stakeTree(faces, groundAt, { ...tree, ...STAYS }));
}
