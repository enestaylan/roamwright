/**
 * Shopping hours in the two arcades. A turn stands for a visit and service at that
 * counter, with quiet displays between visits. The rota is estimated.
 * @module
 */
import { lessonHours } from 'roamwright/motion/towns/place-hours.js';

/** Hourly turns starting just before ten. */
export const turns = (...periods) => lessonHours({ first: 9.9, long: 0.99, gap: 0.01, count: 12, periods });

/** The sellers and a few customers of the two houses. */
export const trade = (room, hours, storey = 1) => ({ storey, room, does: 'shop', isApart: true, many: 1, staff: 1, hours });

/** Diners stay longer and take their places at the tables. */
export const table = (room, hours, seats = ['chair'], many = 2) => ({
  storey: 1,
  room,
  hours,
  seats,
  many,
  isApart: true,
  does: { dine: 6, chat: 4, drink: 3, phone: 1 },
  minutes: [8, 30],
});

/** Behind the coffee counter on the back wall, looking out into the room. */
export const barista = (x, z, hours, yaw = Math.PI) => ({ storey: 1, look: 'barista', spots: [[x, z, yaw]], hours });
