/**
 * Where to stand in and before Bilkent Center for a look at each part of it, in the plan's own metres.
 *
 * @module
 */

const eye = 1.65;
/** What lies in the middle of its page's land. */
export const middle = [115, 77];

/** Where to stand for a look at each part of the house, for its page (`building.html?name=center`). */
export const views = [
  { name: 'gable', eye: [122, 1.7, 146], look: [135, 5, 116] },
  { name: 'nave', eye: [131, eye, 114], look: [135, 4, 82] },
  { name: 'street', eye: [122, eye, 74.4], look: [80, 3, 73] },
  { name: 'west street', eye: [54, eye, 75], look: [20, 1.8, 72] },
  { name: 'tills', eye: [70.5, eye, 62.6], look: [58, 1.1, 53] },
  { name: 'market', eye: [34, eye, 62], look: [38, 1.4, 30] },
  { name: 'fruit', eye: [29.4, eye, 31.6], look: [36, 0.8, 21] },
  { name: 'aisle', eye: [57.95, eye, 46.6], look: [57.95, 1.3, 30] },
  { name: 'counters', eye: [47, eye, 14.6], look: [34, 1.2, 10] },
  { name: 'food', eye: [30, eye, 81], look: [8, 1.4, 98] },
  { name: 'new walk', eye: [112, eye, 41.6], look: [150, 2, 40] },
  { name: 'glass walk', eye: [66, eye, 99.6], look: [96, 2.2, 99] },
  { name: 'bookshop', eye: [88, eye, 80], look: [82, 1.3, 91] },
  { name: 'station', eye: [208, eye, 124.6], look: [170, 3, 121] },
  { name: 'travelators', eye: [54.5, -1.75, 115.65], look: [55.4, 1.4, 100] },
  { name: 'station front', eye: [124, 1.7, 132], look: [153, 4, 126] },
  { name: 'south front', eye: [92, 6, 172], look: [112, 5, 122] },
];
