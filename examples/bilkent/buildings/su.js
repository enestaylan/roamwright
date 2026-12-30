/**
 * SU, the National Nanotechnology Research Centre (UNAM): five storeys, fields of small red wall tiles between grey-beige piers. It is a house of research and
 * shut to visitors, but for its entrance hall. Its outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL); where the door is follows from the path
 * that leads there; the hall is a guess.
 *
 * @module
 */
import { hallOnlyPlan } from 'roamwright/geometry/premises/hall-only-plan.js';
import { atDoor } from 'roamwright/geometry/rooms/furniture-groups.js';
import { PLAIN_HOUSE } from '../dress.js';
import { OFFICE } from '../hours.js';

const TILES = 0x9c3b2a,
  PIER = 0xb4aa9a;

/** The house as `readBuilding` takes it: five storeys and an attic that stands back, all but the hall behind shut doors. */
export default hallOnlyPlan({
  ...PLAIN_HOUSE,
  name: 'UNAM (SU)',
  ...{ at: [-96.1, 153.5], y: 6.6, turn: -0.038 },
  outline: [[0, 19.4], [0, -3], [2.4, -3.6], [2.4, -22.3], [-46.3, -22.4], [-46.2, -7.2], [-40.2, -7.3], [-40.2, 5.1], [-21, 5.1], [-21, 19.4]], // prettier-ignore
  storeys: [
    4.5,
    4.1,
    4.1,
    4.1,
    4.2,
    {
      height: 3,
      outline: [
        [-3, 16.4],
        [-3, -19.2],
        [-43.2, -19.3],
        [-43.2, -10.2],
        [-37.2, -10.3],
        [-37.2, 2.1],
        [-18, 2.1],
        [-18, 16.4],
      ],
      front: { wall: { surface: 'metal', colour: 0x8d9092 }, piers: null },
    },
  ],
  hall: [-9, -2.6, null, 7],
  door: { at: [0, 0], wide: 1.8, high: 2.4, leaves: 2, name: 'main', glazed: { wide: 3.6, high: 3.3, across: 4, up: [2.4, 0.9] } },
  things: [
    { thing: 'officeDesk', places: [[-5.6, 4.6, Math.PI / 2]] },
    { thing: 'swivelChair', places: [[-6.7, 4.6, Math.PI / 2]] },
    { thing: 'beamSeats', count: 3, places: [[-2.6, 6.4, Math.PI]] },
  ],
  front: {
    wall: { surface: 'tile', colour: TILES, wear: 0.2 },
    windows: {
      band: true,
      every: 1.7,
      sill: 1.05,
      head: 2.3,
      panes: [1, 1],
      frame: 0xe9e8e4,
      hood: { out: 0.5, high: 0.05, colour: 0xe9e8e4 },
    },
    piers: { every: 7, width: 0.8, out: 0.2, surface: 'render', colour: PIER },
    base: { high: 0.8, surface: 'stone', colour: PIER },
    crown: { kind: 'parapet', high: 1, surface: 'render', colour: PIER, wear: 0.25 },
  },
});

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 14, boxes: 0.08, units: 7, hoods: 10, panels: 4, seed: 19 },
  things: [
    ...atDoor([0.02, 0, Math.PI / 2], { wide: 3, lamps: false }),
    { thing: 'wallName', letters: { text: 'UNAM', high: 0.7, out: 0.05, color: 0xf0efeb }, y: 3.7, places: [[0.22, 5, Math.PI / 2]] },
    {
      thing: 'doorCanopy',
      wide: 5.4,
      deep: 2.6,
      high: 3.4,
      thick: 0.25,
      posts: 2,
      lamps: 3,
      of: 'iron',
      color: 0xd9d8d4,
      places: [[0, 0, Math.PI / 2]],
    },
  ],
  ways: [
    {
      line: [
        [6.4, 0],
        [9.4, 0.4],
      ],
      width: 4,
    },
  ], // to the service road
  flights: [{ from: [6.6, 0], to: [3, 0], y0: -1.95, y1: 0, width: 5, steps: 12, surface: 'stone', colour: 0xc9bfa8, cheeks: { width: 0.9, rise: 0.5, surface: 'stone', colour: 0xcdbfa4 } }], // prettier-ignore
};

/** Who is in it and when, for whoever lets people in, as in the other houses. */
export const people = [
  { rooms: ['hall'], use: 'corridor', does: 'walk', many: 3, hours: OFFICE },
  { rooms: ['hall'], use: 'beamSeats', does: 'sit', with: ['phone'], share: 0.3, hours: OFFICE },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [14.5, 3, 36.3], look: [-8, 8, 0] },
  { name: 'door', eye: [5.5, 0.4, -1.5], look: [0, 1.8, 0.4] },
  { name: 'hall', eye: [-1.4, 1.7, 5.4], look: [-8, 1.2, -1], fov: 72 },
];
