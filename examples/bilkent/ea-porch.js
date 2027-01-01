/**
 * EA's drive under the entrance roof (north/04, 100, 101, 115).
 * The side piers return along the stair. The lettering faces into the porch.
 *
 * @module
 */

const RENDER = { surface: 'render', colour: 0xb9a783 },
  BEAM = { ...RENDER, y: -1.8, under: 5.4, thick: 0.32 };

/** White ceiling panels between the cream beams and the two pairs of piers under them. */
export const porches = [
  {
    ...RENDER,
    outline: [[0.2,-4.3], [17.2,-4.3], [17.2,4.4], [0.2,4.4]], // prettier-ignore
    under: 3.92,
    thick: 0.78,
    ceiling: { surface: 'paint', colour: 0xf1f0ed },
    lamps: { places: [[1.7, -1.9], [1.7, 1.9], [8.6, 0]], size: 0.36, colour: 0xf4efe2, rim: { out: 0.03, deep: 0.03, colour: 0xd8d4ca } }, // prettier-ignore
  },
  ...[-3.8, 3.8].map(z => ({
    ...BEAM,
    outline: [[0.2,z-0.3], [17.2,z-0.3], [17.2,z+0.3], [0.2,z+0.3]], // prettier-ignore
    piers: { places: [[3.4,z], [15,z]], size: [2.2, 0.6] }, // prettier-ignore
  })),
  ...[3.4, 15].map(x => ({
    ...BEAM,
    outline: [[x-0.3,-3.5], [x+0.3,-3.5], [x+0.3,3.5], [x-0.3,3.5]], // prettier-ignore
  })),
];
