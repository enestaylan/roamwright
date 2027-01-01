/**
 * West of AB, looking across the bend into the car park (south-middle/107 and nanotam-unam/06).
 * The seven steps and the pale walls are visible. The tree hides the north end and the return
 * of the landing behind the cypress. Their lengths are estimates in the building's frame.
 * @module
 */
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
        [-19.88, 22.4],
        [-17.4, 22.4],
        [-17.4, 17.05],
      ],
    },
    ...[
      [7.6, 12.25],
      [17.05, 22.4],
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
