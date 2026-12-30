/**
 * The south entrance of Marmara, in metres from the glass doors.
 *
 * @module
 */
const WEST = -Math.PI / 2,
  STEEL = 0x8f969a,
  STONE = { surface: 'travertinePanels', colour: 0x9f9487, wear: 0.14, dado: null },
  POST = { at: [[4.5, 0.25]], round: true, wide: 0.6, surface: 'paint', colour: 0x353d40 };

/** The same boarded ceiling over both entrances and the upper dining room. */
export const BOARDS = { surface: 'wood', colour: 0xdcae78 };
/** The glazed steel leaves at the entrances and on the terrace. */
export const LEAF = { color: 0x7e868a, panes: true };
/** Both west entrances have two storeys of glass and four pairs of doors. */
export const GLASS_WALL = {
  wide: 5,
  high: 6.6,
  across: 4,
  up: [2.4, 2.1, 2.1],
  frame: STEEL,
  coat: 0x36464e,
  doors: [0.125, 0.375, 0.625, 0.875],
};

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

/** Keep the height over the glazing and the mat. The corner of the gallery rests on the round post. */
export const southGallery = {
  inset: [
    [4.05, -0.2],
    [4.05, 14],
    [8, 14],
    [8, -0.2],
  ],
  parts: [
    { name: 'southLanding', ceiling: BOARDS, wall: STONE, sides: { upperRoom: 'open' } },
    { name: 'southVoid', over: 'southHall', ceiling: BOARDS, wall: STONE, sides: { upperRoom: 'open', southLanding: 'open' } },
  ],
};

/** The way from the west door to the two dining rooms. */
export const southHall = {
  name: 'southHall',
  wall: STONE,
  doors: [
    { at: [0, 0], glazed: GLASS_WALL, wide: 1.15, high: 2.3, leaves: 2, look: LEAF, name: 'main' },
    { to: 'lowerHall', at: [8, 0], wide: 2.4, high: 2.6, kind: 'open' },
  ],
  things: [
    { thing: 'noticeBoard', y: 1.1, places: [[7.86, -4.6, WEST]], wide: 3, heading: 0x1f3358 },
    { thing: 'menuBoard', y: 1.5, places: [[2.9, -7.61, 0]] },
    { thing: 'doormat', y: 0, places: [[1.5, -0.9, -1.007]], wide: 5, deep: 1.8 },
    {
      thing: 'pottedPlant',
      y: 0,
      places: [
        [-0.4, -6.9, 0.3],
        [2.7, 1.9, 2],
      ],
    },
    { thing: 'sortingBins', y: 0, places: [[5.9, -7.45, 0]] },
    { thing: 'paddedBench', y: 0, places: [[2.9, -7.4, 0]], wide: 2 },
    { thing: 'extinguisher', y: 0.85, places: [[7.86, -2, WEST]] },
  ],
  columns: POST,
};
