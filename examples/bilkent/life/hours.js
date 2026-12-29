/**
 * The hours the campus keeps: lectures of fifty minutes from half past eight, with ten between two of them, an hour at noon when the canteens fill, clubs and the library in the evening.
 * @module
 */
import { lessonHours } from 'roamwright/motion/towns/place-hours.js';

/** The first lecture's hour, how long one is and how long the change after it (hours), and how many the day holds. */
export const LECTURE = { first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9 };

const DAY = { ...LECTURE, during: 0.24, between: 1, noon: 4, atNoon: 0.9, evening: 0.35, night: 0.06 };

/** How many are out of doors by the hour of a working day in term, as a share of the busiest. */
export const OUT = lessonHours(DAY);

/** And about the square, among the houses of the lectures: a handful while they are held. */
export const SQUARE_OUT = lessonHours({ ...DAY, during: 0.05 });

/** How many of those stay somewhere, on the grass, on the steps, on a bench, beside those who go from door to door. */
export const STAY = [[7.5, 0.1], [9, 0.45], [10.5, 0.62], [12.4, 0.74], [13.6, 0.7], [16, 0.68], [18, 0.6], [21, 0.4], [23.5, 0.15]]; // prettier-ignore

const { first, long, gap } = LECTURE;
/**
 * The hours of a room by its lectures: full while one is held and empty between two.
 *
 * @param {number[]} which The numbers of its lectures that day, 0 the one at half past eight.
 * @returns {[number, number][]} For `shareAt`.
 */
export const heldAt = which =>
  which.flatMap(n => {
    const from = first + n * (long + gap);
    return [[from - gap * 0.8, 0], [from - gap * 0.2, 1], [from + long, 1], [from + long + 0.01, 0]]; // prettier-ignore
  });
