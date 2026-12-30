/**
 * The south entrance of Marmara, in metres from the glass doors.
 *
 * @module
 */
const WEST = -Math.PI / 2,
  NOTICE = { wide: 3, heading: 0x1f3358 },
  STONE = { surface: 'travertinePanels', colour: 0x9f9487, wear: 0.14, dado: null },
  POST = { at: [[4.5, 0.25]], round: true, wide: 0.6, surface: 'paint', colour: 0x353d40 };

/** The stair beside the doors on both floor plans. Turn it along the partition to clear the angled front. */
export const southStair = {
  area: [5.55, 2.25, 7.92, 6.58],
  up: '+z',
  turns: 1,
  wide: 1.12,
  surface: 'stone',
  colour: 0xb5b9be,
  rail: { hand: 0xa17b6c, colour: 0x95999a },
};

/**
 * Keep the height over the glazing and the mat. The corner of the gallery rests on the round post.
 *
 * @param {object} ceiling The boards common to the dining room and both entrances.
 * @returns {object} The upper floor partition, landing inside the cut and void outside.
 */
export function southGallery(ceiling) {
  return {
    inset: [
      [4.05, -0.2],
      [4.05, 14],
      [8, 14],
      [8, -0.2],
    ],
    parts: [
      { name: 'southLanding', ceiling, wall: STONE, sides: { upperRoom: 'open' } },
      { name: 'southVoid', over: 'southHall', ceiling, wall: STONE, sides: { upperRoom: 'open', southLanding: 'open' } },
    ],
  };
}

/**
 * The way from the west door to the two dining rooms.
 *
 * @param {object} o The fittings shared by the two entrances.
 * @param {Function} o.hung Places a fitting at a height in metres.
 * @param {object} o.glazed The two-storey glazing and its door openings.
 * @param {object} o.look The finish of each leaf.
 * @returns {object} The entrance room on the ground floor.
 */
export function southHall({ hung, glazed, look }) {
  return {
    name: 'southHall',
    wall: STONE,
    doors: [
      { at: [0, 0], glazed, wide: 1.15, high: 2.3, leaves: 2, look, name: 'main' },
      { to: 'lowerHall', at: [8, 0], wide: 2.4, high: 2.6, kind: 'open' },
    ],
    things: [
      hung('noticeBoard', 1.1, [[7.86, -4.6, WEST]], NOTICE),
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
    columns: POST,
  };
}
