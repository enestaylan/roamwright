/**
 * Who is in the coffee house by the hour: guests at its tables, the line before the till and those behind the counter.
 * @module
 */
import { BEHIND, QUEUE } from './inside.js';

const GUESTS = [[7.3, 0], [8, 0.35], [9.5, 0.6], [12.5, 0.85], [15.5, 1], [18, 0.9], [21, 0.7], [23, 0.35], [23.9, 0]], // prettier-ignore
  LINE = [[7.3, 0], [8.2, 1], [10, 0.5], [12.6, 1], [14, 0.5], [16, 0.9], [19, 0.6], [22.5, 0.2], [23.5, 0]], // prettier-ignore
  STAFF = [[7, 0], [7.1, 1], [23.9, 1], [24, 0]], // prettier-ignore
  // round the ring of columns, past the corner of the store, and into the wing
  along = [
    [[0.3, -4.3], [-2.75, -2.9], [-3.45, -1.4], [-3.72, -0.35], [-3.2, 0.62], [-2.62, 1.45], [-1.5, 2.8], [0, 4.2], [2.6, 2.75], [4.2, 0], [3, -3], [0.3, -4.3]], // prettier-ignore
    [[4.2, 0], [6.3, 0.95], [8.5, 1.55]], // prettier-ignore
    [[-2.75, -2.9], [-3.7, -4.2]], // prettier-ignore
  ];

/** Rows of `peopleIndoors`. */
export const rows = [
  {
    room: 'hall',
    does: { drink: 5, chat: 5, type: 3, read: 2, phone: 3 },
    share: 0.62,
    minutes: [10, 60],
    seats: ['chair', 'sofa'],
    hours: GUESTS,
    along,
  },
  { room: 'hall', does: 'queue', line: QUEUE, serves: 28, many: 4, hours: LINE },
];

/** Posts of `housePosts`. */
export const staff = BEHIND.map(post => ({ look: 'barista', ...post, hours: STAFF }));
