/**
 * The sculpture every head is made from: the skull, the muscles, the fat, the cartilage of the nose and the lids over the eyes of
 * a grown person, put together as one field of parts (creature-field.js), and where its features lie on it. Its breadths, heights and depths
 * are the middle values published for adults, between a man's and a woman's; one person's head is this one moved by their traits
 * (head-traits.js).
 *
 * Millimetres from the middle of the head, level with the pupils: x to the person's left, y up, z forward.
 *
 * @level matter
 * @module
 */
import { drawnToFace, drawnToSides } from './face-depths.js';
import { createCreatureField } from '../bodies/creature-field.js';

/** The ball of each eye, and the lids that lie over it. */
const EYE = {
  at: [31.5, 0, 72],
  ball: 12.1,
  lid: 13.7, // the outer face of the lids, from the middle of the ball
  inner: [16.4, -2.2, 78.2], // where the lids meet beside the nose, and at the outer corner
  outer: [46.2, 0.6, 72],
  up: 4.6, // the edge of the upper lid over the pupil's middle, and of the lower one below it
  low: 5.8,
  crease: 3.7, // the fold of the upper lid above its edge
};
/** The line where the lips meet, from the middle to the corner: across, up. */
const SEAM = [
  [0, -69],
  [5, -68.4],
  [11, -69.2],
  [18, -69.6],
  [26, -69.4],
];
/** The edge of the red of the lips, upper and lower, from the middle to the corner. */
const UPPER_LIP = [
    [0, -61.8],
    [4, -60],
    [9, -61.3],
    [18, -65.7],
    [26, -69.4],
  ],
  LOWER_LIP = [
    [0, -80],
    [6, -79.8],
    [13, -78.2],
    [20, -74.3],
    [26, -69.4],
  ];
/** A nostril's rim: its middle on the underside of the nose, half its length and breadth, and how far it is turned (radians). */
const NOSTRIL = { at: [6.9, -46.8, 103.5], long: 6.2, wide: 3.1, turn: 0.42 };
/** The groove that sets the wing of the nose off from the cheek: across, up. */
const WING = [
  [15.4, -32.5],
  [18.8, -36],
  [20, -41],
  [18.4, -46.5],
];
/** The line of the brow's hair, from beside the bridge to its tail: across, up. */
const BROW = [
  [9, 14.5],
  [20, 18.5],
  [32, 21.2],
  [42, 20.5],
  [54, 14],
];

// In the order they are built up: bone first, then what lies over it.
const PARTS = [
  // the braincase: the back and crown, and the forehead
  { ball: [0, 28, -14], r: [74, 86, 83] },
  { ball: [18, 51, -22], r: [50, 56, 67], k: 24 }, // the crown is broad: its two sides stand up before they meet
  { ball: [0, 38, 25], r: [59, 60, 66], k: 20 },
  { ball: [0, 55, 6], r: [60, 58, 62], k: 24 },
  { ball: [0, -2, -48], r: [56, 48, 48], k: 26 },
  // the mass of the face behind its features, narrowing to the chin
  { ball: [0, -28, 26], r: [54, 62, 55], k: 16 },
  { ball: [0, -62, 48], r: [40, 48, 40], k: 16 },
  // the temples' hollow behind the brow's outer edge
  { ball: [87, 22, 58], r: [18, 27, 26], k: 22, cut: true },
  // the neck: a column that leans forward from the shoulders, the straps from behind the ear to the breastbone, the slope to the
  // shoulders behind
  {
    muscle: [
      [13, -58, -20, 40],
      [14, -125, -30, 41.5],
      [10, -205, -46, 45],
    ],
    k: 16,
  },
  {
    muscle: [
      [48, -44, -35, 8],
      [42.5, -92, -19, 9],
      [31, -146, 6, 9.5],
      [12, -201, 15, 7],
    ],
    k: 22,
  },
  {
    muscle: [
      [18, -78, -60, 14],
      [24, -150, -68, 18],
      [31, -232, -72, 23],
    ],
    k: 34,
  },
  { ball: [0, -203, 27], r: [9, 13, 12], k: 14, cut: true }, // the hollow between the collarbones
  // the windpipe and the voice box
  {
    muscle: [
      [0, -122, 23, 20],
      [0, -140, 17, 19],
      [0, -162, 3, 17],
      [0, -205, -10, 14],
    ],
    k: 26,
  },
  // the jaw: from its hinge down the ramus to the angle, along the body to the chin
  {
    muscle: [
      [56, -22, -2, 4],
      [53, -54, -5, 5],
      [51.5, -73, -3, 7],
      [44, -86, 20, 7.5],
      [32, -98, 47, 8],
      [14, -106, 77, 10],
    ],
    k: 12,
  },
  { ball: [44, -46, 12], r: [12, 28, 21], k: 20 }, // the muscle that shuts it
  { ball: [44, -42, 38], r: [13, 28, 27], k: 24 }, // the flesh of the cheek between the bone and the jaw
  // under its edge the throat goes in
  {
    muscle: [
      [50, -92, 6, 4],
      [36, -112, 36, 5],
      [16, -124, 58, 5],
    ],
    k: 14,
    cut: true,
  },
  // the flesh over the body of the jaw: the cheek falls to the bone's edge in one line, up to the chin
  {
    muscle: [
      [45, -70, 18, 5],
      [42.5, -83, 35, 6],
      [31, -89, 56, 7],
      [20, -92, 68, 6],
    ],
    k: 18,
  },
  { ball: [0, -103, 82], r: [18, 13, 15], k: 14 }, // the chin, and its two points
  { ball: [9, -105, 81], r: [10, 8, 11], k: 14 },
  // the teeth stand the mouth forward
  { ball: [0, -65, 71], r: [38, 35, 28], k: 20 },
  // the brow's ridge and the bone between the brows
  {
    muscle: [
      [8, 19, 88, 5.5],
      [26, 23, 82.5, 6],
      [42, 20.5, 68.5, 6],
      [51, 10, 56, 5],
    ],
    k: 20,
  },
  { ball: [0, 18, 88], r: [14, 11, 10], k: 12 },
  // the cheekbone, from under the eye round to its arch before the ear
  {
    muscle: [
      [31, -27, 71, 7],
      [46, -21, 60, 8],
      [60.5, -20, 36, 7.5],
      [63.5, -15, 8, 6],
    ],
    k: 26,
  },
  // the sockets, pressed in under the brow, deepest beside the nose
  { ball: [30, -1, 93], r: [17, 11, 11], k: 12, cut: true },
  // the soft pads of the cheeks: beside the nose, over the bone, before the jaw
  { ball: [30, -32, 70], r: [18, 17, 14], k: 20 },
  { ball: [27, -56, 61], r: [16, 22, 18], k: 18 },
  // the nose: the bone of the bridge, the ridge down to the tip, its sides
  {
    muscle: [
      [0, 10, 87, 6],
      [0, -1, 89.8, 5],
      [0, -15, 99, 4.9],
      [0, -28, 107.4, 5.6],
      [0, -37, 111.4, 6.4],
    ],
    k: 10,
  },
  {
    muscle: [
      [3.5, 6, 77.5, 7],
      [5.4, -14, 85.5, 8],
      [7.6, -31, 92.5, 8.6],
    ],
    k: 10,
  },
  // where its sides run out into the cheeks
  {
    muscle: [
      [13.5, 1, 76, 6],
      [16.5, -18, 76, 7.5],
      [21, -34, 78, 9.5],
    ],
    k: 14,
  },
  { ball: [9, -33.5, 98.5], r: [4.4, 6, 6], k: 8 }, // between the ridge and the wing
  { ball: [3, -37.4, 111.8], r: [4.4, 5, 5.4], k: 7 }, // the two halves of the tip
  // the wings
  { ball: [12.3, -40.6, 97], r: [4.8, 6.6, 10], tilt: 0.1, yaw: 0.32, roll: 0.12, k: 8 },
  { ball: [6.6, -42.6, 101.5], r: [6.4, 3, 8], k: 4 },
  // the post between the nostrils
  {
    muscle: [
      [0, -44.5, 109.5, 3.6],
      [0, -47.5, 101, 4],
      [0, -51, 95, 4.5],
    ],
    k: 5,
  },
  // the ridges and the groove from the nose to the lip
  {
    muscle: [
      [4.8, -51, 98, 1.6],
      [5.6, -60, 100.4, 1.9],
    ],
    k: 8,
  },
  {
    muscle: [
      [0, -52, 103.6, 1.9],
      [0, -60, 104.6, 2.1],
    ],
    k: 7,
    cut: true,
  },
  // the lips: the upper one's middle bead and its wings, the lower one's two pillows
  { ball: [0, -65.8, 98.9], r: [4.6, 3.8, 5.6], k: 5 },
  {
    muscle: [
      [0, -65, 99.3, 5],
      [9, -65, 98, 5],
      [18, -66.9, 92.8, 3.8],
      [26, -69.4, 85.6, 1.6],
    ],
    k: 5,
  },
  {
    muscle: [
      [0, -74.6, 97.2, 6.2],
      [8, -74.3, 96.8, 6.4],
      [17, -72.6, 92, 5],
      [26, -69.8, 85.6, 2],
    ],
    k: 9,
  },
  // the hollow under the lower lip
  {
    muscle: [
      [0, -87, 102, 3.4],
      [10, -87, 100.6, 2.9],
    ],
    k: 12,
    cut: true,
  },
  // the fold from the wing of the nose toward the mouth's corner, running out before it
  {
    muscle: [
      [22.5, -43, 92.4, 1],
      [28, -52, 90.6, 0.8],
      [32, -60, 89, 0.4],
    ],
    k: 6,
    cut: true,
  },
  // the lids over the ball, the fat under the brow, the bag below, the pink corner beside the nose
  { ball: [49, 4, 63.5], r: [6, 11, 6.6], k: 8 },
  { ball: [18.5, 6, 75.5], r: [5, 7, 6], k: 6 },
  {
    muscle: [
      [19, -11, 74.2, 4],
      [31, -15, 72.6, 4.4],
      [42, -12, 68.4, 4.4],
      [49, -4, 62.3, 4.8],
    ],
    k: 14,
  },
  { ball: EYE.at, r: [EYE.lid, EYE.lid, EYE.lid], k: 9 },
  {
    muscle: [
      [21, 12, 80, 3.5],
      [32, 15, 81.2, 5.5],
      [45, 11, 71, 5],
    ],
    k: 11,
  },
];

/**
 * The sculpted head every person starts from, as a distance field in the head's own millimetres: `distance(x, y, z)` is less than 0
 * inside, `gradient` the way out. One person's own face is drawn from it by `geometry/people/head-traits.js`.
 */
const headForm = drawnToFace(drawnToSides(createCreatureField(PARTS)));

export { BROW, EYE, LOWER_LIP, NOSTRIL, SEAM, UPPER_LIP, WING, headForm };
