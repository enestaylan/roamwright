/**
 * West of AB, looking across the bend into the car park (south-middle/107 and nanotam-unam/06).
 * The seven steps and the pale walls are visible. The turn behind the cypress is inferred.
 * NANOTAM's plant yard starts at (-19.94, 23.02) in this frame. Its west pavement ends at
 * (-21.47, 36.77), with room for the walk between the service wall and the first parking bay.
 * @module
 */
import { turnedAbout } from 'roamwright/math/plane/turned.js';
import ab from '../buildings/ab.js';
import { RESEARCH } from './research.js';
import { approach } from '../approach.js';

const WALL = {
    width: 0.24,
    rise: 0.46,
    surface: 'stone',
    colour: 0xf4e7d2,
    cap: { high: 0.055, out: 0.018, colour: 0xd8cebc },
  },
  STONE = { surface: 'granite', colour: 0x979699 },
  PAVING = { surface: 'flags', colour: 0xd9d3c6 };

const at = turnedAbout(...ab.at, ab.turn);

/** Grade the verge with the flags from AB to the plant yard. Grading just the paving leaves a trench beside the landing. */
export const CYPRESS_RETURN = {
  line: [
    [-21.53, 23.45, 4.35],
    [-21.88, 30, 5.02],
  ].map(([u, v, rise]) => {
    const [x, z] = at(u, v);
    return [x, ab.y + rise, z];
  }),
  width: 1.65,
  flat: 0.85,
  blend: 1,
  firm: true,
};

/** The raised walk turns south beside the red screen. The forecourt meets the slope to the west. */
const RED_CORNER = approach({
  flights: [{ ...STONE, from: [-22.4, 14.65], to: [-19.88, 14.65], width: 4.8, steps: 7, y0: 3.3, y1: 4.35, cheeks: WALL }],
  aprons: [
    {
      ...PAVING,
      y: 3.3,
      outline: [
        [-24, 7.6],
        [-24, 22.4],
        [-22.4, 22.4],
        [-22.4, 7.6],
      ],
    },
    {
      // Away from the level landing, follow the crossfall of the verge all the way to the lane.
      ...PAVING,
      follows: true,
      outline: [
        [-32, 12.25],
        // The outside of the rounded one-way lane, with the kerb left exposed.
        [-32, 13.24],
        [-31.2, 13.67],
        [-30.51, 14.13],
        [-29.94, 14.67],
        [-29.47, 15.28],
        [-29.12, 15.88],
        [-28.86, 16.49],
        [-28.7, 17.05],
        [-24, 17.05],
        [-24, 12.25],
      ],
    },
    {
      ...STONE,
      y: 4.35,
      outline: [
        [-19.88, 17.05],
        [-19.88, 20.65],
        [-22.32, 20.65],
        [-22.32, 22.95],
        [-17.4, 22.95],
        [-17.4, 18.3],
        [-16.8, 18.3],
        [-16.8, 17.05],
      ],
    },
    {
      // Leave the far end on the same grade as the flags running south past the plant yard.
      ...PAVING,
      follows: true,
      outline: [
        [-22.32, 22.95],
        // The concrete flue base projects into the verge. Pass west of it, clear of the bays.
        [-22.58, 34.3],
        [-22.54, 36.94],
        [-22.22, 38],
        [-20.7, 38],
        [-21.55, 36.94],
        [-21.58, 34.3],
        [-20.69, 22.95],
      ],
    },
    ...[
      [7.6, 12.25],
      [17.05, 20.65],
    ].map(([a, b]) => ({
      surface: 'soil',
      colour: 0x574736,
      follows: true,
      edge: WALL,
      outline: [
        [-22.4, a],
        [-22.4, b],
        [-19.88, b],
        [-19.88, a],
      ],
    })),
  ],
});

/** Outdoor approaches separate from the public doors, in each research building's own frame. */
export const RESEARCH_COURTS = [...Object.values(RESEARCH), { ...ab, around: RED_CORNER }];
