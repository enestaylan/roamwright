/**
 * The day of a house of lectures, for the notes in `buildings/` on who is in a house and when: hours of the clock, `[from, to]`.
 *
 * @module
 */
/** The lectures, fifty minutes each, from half past eight on. */
export const LECTURES = Array.from({ length: 9 }, (_, i) => [8.5 + i, 9.33 + i]);
/** The ten minutes between two of them, in which everybody is on the stairs and in the corridors. */
export const CHANGES = LECTURES.map(([, over]) => [over, over + 0.17]);
/** Of an office, with an hour for lunch. */
export const OFFICE = [
  [8.75, 12.25],
  [13.25, 17.5],
];
/** While there are students in the house. */
export const DAY = [[8.25, 18.5]];
/** When the lectures are over and a few still work at the computers. */
export const EVENING = [[18.5, 22.5]];
