/**
 * The lower arcade in inside/121. Opening hours and custom are estimated from the neighbouring centre.
 * @module
 */
import { COFFEE, OPEN } from '../data/center.js';

/** A single visitor opposite the fitted seller, and the first tables behind the café's low screen. */
export const rows = [
  { storey: 1, room: 'hall', does: { chat: 5, phone: 1 }, many: 1, hours: OPEN, spots: [[68.64, 36.95, 0]], minutes: [1, 3] },
  {
    storey: 1,
    room: 'lokal',
    does: { drink: 5, chat: 4 },
    many: 2,
    hours: COFFEE,
    isApart: true,
    staff: false,
    seats: ['paddedChair'],
    minutes: [5, 25],
  },
];
