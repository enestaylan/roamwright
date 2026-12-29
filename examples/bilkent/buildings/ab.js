/**
 * AB, a house of micro- and nanotechnology: five storeys, a foot of beige stone, white above, small square windows. Shut to visitors but for its entrance hall.
 * Its outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL); the door and the hall are a guess.
 *
 * @module
 */
import { hallOnlyPlan } from 'roamwright/geometry/premises/hall-only-plan.js';
import { atDoor } from 'roamwright/geometry/rooms/furniture-groups.js';
import { PLAIN_HOUSE } from '../dress.js';
import { OFFICE } from '../hours.js';

const WHITE = 0xe6e4de,
  STONE = 0xc9b99a;

/** The house as `readBuilding` takes it: five storeys, all but the hall behind shut doors. */
export default hallOnlyPlan({
  ...PLAIN_HOUSE,
  name: 'AB',
  ...{ at: [-162.2, 112.7], y: 6.8, turn: 0.11 },
  outline: [[-16.8, -22], [-16.8, 21.8], [0, 21.8], [0, -22]], // prettier-ignore
  storeys: [{ height: 4.2, front: { wall: { surface: 'stone', colour: STONE } } }, 3.7, 3.7, 3.7, 3.7],
  hall: [-7.5, -4.5, null, 4.5],
  door: { at: [0, 0], wide: 1.8, high: 2.4, leaves: 2, name: 'main', look: { panes: true, of: 'iron' } },
  things: [{ thing: 'beamSeats', count: 3, places: [[-3.4, 3.9, Math.PI]] }], // prettier-ignore
  front: {
    wall: { surface: 'render', colour: WHITE, wear: 0.06 },
    windows: { every: 2.9, width: 1.1, sill: 1.1, head: 2.2, panes: [1, 1] },
    crown: { kind: 'parapet', high: 0.9, surface: 'render', colour: WHITE, wear: 0.25 },
  },
});

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 14, boxes: 0.06, units: 4, hoods: 6, seed: 29 },
  things: [
    ...atDoor([0.02, 0, Math.PI / 2], { lamps: false }),
    { thing: 'wallName', letters: { text: 'AB', high: 0.6, out: 0.05, color: 0x4a4642 }, y: 3.2, places: [[0.03, 3.4, Math.PI / 2]] },
    { thing: 'doorCanopy', wide: 3.8, deep: 1.8, high: 2.8, thick: 0.22, posts: 0, lamps: 2, color: STONE, places: [[0, 0, Math.PI / 2]] },
  ],
  ways: [
    {
      line: [
        [2.8, 0],
        [5.6, 0],
      ],
      width: 3.4,
    },
  ],
  flights: [{ from: [2.9, 0], to: [1.9, 0], y0: -0.48, y1: 0, width: 3.4, steps: 3, colour: 0xb7aa90 }],
};

/** Who is in it and when, for whoever lets people in, as in the other houses. */
export const people = [
  { rooms: ['hall'], use: 'corridor', does: 'walk', many: 3, hours: OFFICE },
  { rooms: ['hall'], use: 'beamSeats', does: 'sit', with: ['phone'], share: 0.3, hours: OFFICE },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [26.3, 0.9, 18.2], look: [-6, 7, 0] },
  { name: 'door', eye: [9, 1.1, 3], look: [0, 1.8, 0] },
  { name: 'hall', eye: [-1, 1.7, 3.6], look: [-6.6, 1.2, -3], fov: 72 },
];
