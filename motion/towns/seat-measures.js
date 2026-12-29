/**
 * What seats people sit on measure, for whoever puts people on them.
 *
 * @level matter
 * @module
 */

/** How high the seat is that the pose of one who sits is made for, metres over the ground they are put on (walking/body-poses.js). */
export const SEAT_HEIGHT = 0.45;
/** How much lower than that the ring of a high stool is on which one's feet rest. */
export const STOOL_RING = 0.05;
/** Metres between the middles of two seats up to which they are side by side. */
export const MOST_SEATS_APART = 0.95;
/** The ways to stay somewhere on one's feet, by which no seat is asked for. */
export const STANDING = new Set(['talk', 'wait', 'phone']);
