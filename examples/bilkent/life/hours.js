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

/** Who waits in the entrance halls and passes along the corridors of teaching buildings. */
export const WAITING = [[8, 0], [8.5, 1], [19, 0.7], [22, 0]]; // prettier-ignore
