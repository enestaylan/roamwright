/**
 * Shopping hours in the two arcades. A turn stands for a visit and service at that
 * counter, with quiet displays between visits. The rota is estimated.
 * @module
 */
import { lessonHours } from 'roamwright/motion/towns/place-hours.js';

/**
 * Hourly turns starting just before ten.
 * @param {...number} periods Which hours of trade, from 0 for the first.
 * @returns {number[][]} The share at each hour of the day.
 */
export const turns = (...periods) => lessonHours({ first: 9.9, long: 0.99, gap: 0.01, count: 12, periods });

/**
 * The sellers and a few customers of the two houses.
 * @param {string} room The shop in the plan.
 * @param {number[][]} hours Its turns during the day.
 * @param {number} [storey=1] Floor counted from the lowest, including the basement.
 * @returns {object} A shopping row for `peopleIndoors`.
 */
export const trade = (room, hours, storey = 1) => ({ storey, room, does: 'shop', isApart: true, many: 1, staff: 1, hours });

/**
 * Diners stay longer and take their places at the tables.
 * @param {string} room The dining room in the plan.
 * @param {number[][]} hours Demand by hour.
 * @param {string[]} [seats=['chair']] Kinds of seats by the tables.
 * @param {number} [many=2] Diners at the busiest hour.
 * @returns {object} A dining row for `peopleIndoors`.
 */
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

/**
 * Behind the coffee counter on the back wall, looking out into the room.
 * @param {number} x Across the plan in metres.
 * @param {number} z Down the plan in metres.
 * @param {number[][]} hours The shift by hour.
 * @param {number} [yaw=Math.PI] Facing in radians from +z.
 * @returns {object} A coffee counter post for `housePosts`.
 */
export const barista = (x, z, hours, yaw = Math.PI) => ({ storey: 1, look: 'barista', spots: [[x, z, yaw]], hours });
