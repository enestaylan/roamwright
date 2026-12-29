/**
 * The coffee house that stands alone by the traffic lights (Üniversiteler Mah. No 72, Bilkent Park): one hall under a tiled roof with a lantern, a
 * veranda and two gardens. Its body is in `../coffee-house/shape.js`, its rooms in `inside.js`, its veranda and gardens in `outside.js`.
 * @module
 */
import { around, LEVEL } from '../coffee-house/outside.js';
import { groundOf } from '../coffee-house/place.js';
import { rooms } from '../coffee-house/inside.js';
import { WING_SOUTH, WING_EAST, WING_NORTH, NORTH, NORTH_WEST, OUTLINE, roof, TONES, wallOf } from '../coffee-house/shape.js';

const TALL = { width: 0.95, sill: 0.35, head: 2.85, panes: [1, 1], frame: TONES.black, bar: 0.05 },
  near = (from, to) => wallOf(from, to).at(Math.hypot(to[0] - from[0], to[1] - from[1]) / 2, 0);

/** Its plan, for `readBuilding`: where it stands in the world, its outline, rooms, fronts and roof. */
export default {
  name: 'Starbucks',
  ...{ at: groundOf.at, y: groundOf.FLOOR, turn: 0, outline: OUTLINE },
  storeys: [{ height: 5.4, rooms }],
  front: {
    wall: { surface: 'render', colour: TONES.render, wear: 0.16 },
    windows: null,
    crown: { kind: 'none' },
    base: { high: 1.05, out: 0.006, surface: 'render', colour: TONES.foot, wear: 0.3 },
  },
  fronts: [
    { near: near(NORTH, NORTH_WEST), windows: { ...TALL, at: [1.25, 2.85] } },
    { near: near(WING_SOUTH, WING_EAST), windows: { ...TALL, at: [1, 2.9] } },
    { near: near(WING_EAST, WING_NORTH), windows: { ...TALL, at: [1.4] } },
  ],
  style: { dressing: null, door: { frame: TONES.black } },
  roof,
};
export { around };

export { place } from '../coffee-house/place.js';

/** The land it stands in, for a page that shows it by itself: as `groundsAt` gives it. */
export { groundsAt as grounds } from '../coffee-house/grounds.js';

/** The land round it, seen from its floor. */
export const street = LEVEL;

/** Where one sees it best: `eye` and `look` as `[x, height over its floor, z]`. */
export const views = [
  { name: 'front', eye: [9.6, 1.1, -24], look: [5, 1.4, -8] },
  { name: 'ramp', eye: [11.4, 1.35, -20.5], look: [5.6, 1.35, -8.6] },
  { name: 'garden', eye: [17.6, 1.2, -13.4], look: [9, 1.2, -5], fov: 62 },
  { name: 'back', eye: [7.4, 1.2, 15.2], look: [-1.4, 1.2, 5], fov: 68 },
  { name: 'above', eye: [18, 14, -20], look: [2, 1, -2] },
  { name: 'veranda', eye: [3.6, 1.65, -8.2], look: [10, 1.2, -4], fov: 68 },
  { name: 'entrance', eye: [1.5, 1.65, -6.2], look: [-1, 1.5, 2], fov: 72 },
  { name: 'counter', eye: [-2.2, 1.65, -3.6], look: [-6, 1.5, 0.4], fov: 72 },
  { name: 'stove', eye: [-2.4, 1.55, 1.6], look: [2, 1.4, 1], fov: 68 },
  { name: 'wing', eye: [5.2, 1.65, 0.2], look: [4.6, 1.7, -8], fov: 72 },
  { name: 'windows', eye: [2.6, 1.65, -2.2], look: [-3, 1.5, -6.6], fov: 72 },
  { name: 'south', eye: [-1.2, 1.65, -3.4], look: [0.6, 1.7, 6], fov: 72 },
  { name: 'lantern', eye: [-2.3, 1.4, -0.95], look: [0.4, 5.2, 0.5], fov: 80 },
  { name: 'columns', eye: [-1, 1.3, 1.5], look: [-2.2, 1.55, -7], fov: 62 },
  { name: 'lounge', eye: [-1.5, 1.25, -0.7], look: [3.5, 1.35, 5], fov: 62 },
  { name: 'shelves', eye: [-1.4, 1.6, -2.6], look: [-3, 1.5, -6.6], fov: 62 },
  { name: 'walk', eye: [3, 1.6, -21.5], look: [2.6, 1.4, -8], fov: 62 },
];
