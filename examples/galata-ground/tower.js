/**
 * The great round tower of Galata, for every age of it: where it stands, how large it is and what does not change. How its head looked is
 * each world's own to say (`HEAD_TODAY` is the one that has stood since 1967).
 *
 * Its measures are published ones (Istanbul Encyclopedia, Kure Ansiklopedi): the breadth, the walls, the bands of brick and the whole
 * height. Those marked `estimate` were judged by angle from the street and may be 2 m out.
 * @module
 */

/** The shaft. Metres; angles in radians, 0 to the east and a quarter turn to the south. */
export const TOWER = Object.freeze({
  x: 3.6,
  z: -0.5,
  /** Its foot, on the falling ground: the lowest lane beside it. */
  foot: 40.2,
  radius: 16.45 / 2,
  walls: 3.75,
  /** The outer wall draws in a little on its way up: its radius under the gallery (estimate). */
  topRadius: 7.95,
  /** Heights over the foot of the bands of brick that ring it. */
  bricks: [13.2, 17.17],
  /** The top of the masonry shaft, where a cornice carries the gallery (estimate). */
  shaft: 41,
  stone: [0x9a8f82, 0x7a7068, 0xb5a48f],
  /** The door looks south, over the lane, at the head of a stair that climbs round the western side. */
  door: { angle: (100 * Math.PI) / 180, height: 2.7, width: 1.5 },
  stair: { from: (190 * Math.PI) / 180, to: (110 * Math.PI) / 180, steps: 16, width: 1.8 },
});

/** The head as it stands today: a gallery, a drum of tall arched windows, an eave, a lower ring of small ones, and the cone. */
export const HEAD_TODAY = Object.freeze({
  gallery: 41, // estimate
  masonry: 51.5, // the top of its walls (estimate)
  cone: 62.6, // the foot of the finial
  tip: 69.9,
  windows: 14, // to each of its two rings
  wall: 0xd8d0c0,
  lead: 0x6e7478,
  gold: 0xc9a24a,
});
