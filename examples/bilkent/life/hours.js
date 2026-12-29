/**
 * The hours the campus keeps. Out of doors it is as full at one minute of the day as at the next, whatever is taught: it fills in the morning, most at noon as all go to eat, and
 * empties in the evening. Lectures of fifty minutes, with ten between two of them, go on in the rooms.
 * @module
 */

/** How many are out of doors by the hour of a working day in term, as a share of the busiest. */
export const OUT = [[0, 0.05], [6, 0.03], [7.5, 0.25], [8.5, 0.7], [11, 0.8], [12.2, 1], [13.5, 1], [15, 0.8], [17.5, 0.8], [19, 0.5], [21, 0.3], [23, 0.08]]; // prettier-ignore

/** How many of the groups at a door are out there: all or all but one by day, and somebody at any hour. */
export const AT_DOORS = [[0, 0.3], [6.5, 0.3], [7.5, 0.7], [8.5, 1], [17.5, 1], [20, 0.65], [23, 0.3]]; // prettier-ignore

/** How many of those stay somewhere, on the grass, on the steps, on a bench, beside those who go from door to door. */
export const STAY = [[7.5, 0.1], [9, 0.45], [10.5, 0.62], [12.4, 0.74], [13.6, 0.7], [16, 0.68], [18, 0.6], [21, 0.4], [23.5, 0.15]]; // prettier-ignore

const [first, long, gap] = [8.5, 5 / 6, 1 / 6]; // hours: the first lecture begins, how long one is, and the change after it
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
