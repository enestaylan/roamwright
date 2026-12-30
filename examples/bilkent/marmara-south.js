/**
 * The south entrance of Marmara, in metres from the glass doors.
 *
 * @module
 */
const WEST = -Math.PI / 2;

/** The stair beside the doors on both floor plans. Turn it along the partition to clear the angled front. */
export const southStair = { area: [5.55, 2.25, 7.92, 6.58], up: '+z', turns: 1, wide: 1.12, surface: 'stone', colour: 0xa3a19b };

/** Keep the height over the glazing and the mat, with a gallery off the upper dining room. */
export function southGallery(ceiling) {
  return {
    inset: [
      [4.95, 0.55],
      [4.95, 14],
      [8, 14],
      [8, 0.55],
    ],
    parts: [
      { name: 'southLanding', ceiling, sides: { upperRoom: 'open' } },
      { name: 'southVoid', over: 'southHall', ceiling, sides: { upperRoom: 'open', southLanding: 'open' } },
    ],
  };
}

/** The way from the west door to the two dining rooms. */
export function southHall({ hung, glazed, look }) {
  return {
    name: 'southHall',
    doors: [
      { at: [0, 0], glazed, wide: 1.15, high: 2.3, leaves: 2, look, name: 'main' },
      { to: 'lowerHall', at: [8, 0], wide: 2.4, high: 2.6, kind: 'open' },
    ],
    things: [
      hung('noticeBoard', 1.1, [[7.86, -4.6, WEST]], { wide: 3, heading: 0x1f3358 }),
      hung('menuBoard', 1.5, [[2.9, -7.61, 0]]),
      hung('doormat', 0, [[1.5, -0.9, -1.007]], { wide: 5, deep: 1.8 }),
      hung('pottedPlant', 0, [
        [-0.4, -6.9, 0.3],
        [2.7, 1.9, 2],
      ]),
      hung('sortingBins', 0, [[5.9, -7.45, 0]]),
      hung('paddedBench', 0, [[2.9, -7.4, 0]], { wide: 2 }),
      hung('extinguisher', 0.85, [[7.86, -2, WEST]]),
    ],
    columns: { at: [[4.5, 0.25]], round: true, wide: 0.6, surface: 'paint', colour: 0x1f3358 },
  };
}
