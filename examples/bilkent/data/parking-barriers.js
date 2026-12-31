/**
 * The controlled parking aisles. An aisle crossing the edge of a mapped lot can be a through lane or a bend between bays.
 * @module
 */

// NANOTAM west drive, nanotam-unam/03 and 06. The arm meets the grass above the opposite kerb. The SL2 ramp beyond it is clear (south-middle/72).
const angle = -0.045;

/** Cabinet centres and unit directions toward the opposite verge, with the sizes and finishes for standFitting. */
export const BOOMS = [
  {
    x: -188.63,
    z: 175.9,
    ax: Math.cos(angle),
    az: Math.sin(angle),
    long: 5.18,
    size: [0.4, 0.76, 1.12],
    box: 0xcf847c,
    beacon: 0xe99c52,
    pad: 0xc4bda9,
    stripe: 0.2,
    stripeColour: 0xf3f1ec,
    colour: 0xc6878e,
    post: 0xd0cbc2,
  },
];
