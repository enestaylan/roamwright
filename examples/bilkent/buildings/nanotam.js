/**
 * NANOTAM, the Nanotechnology Research Centre: three storeys in brown-grey cladding with white ribbon windows. Shut to visitors but for its entrance hall. Its
 * outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL); the door stands where the path from the road ends; the hall is a guess.
 *
 * @module
 */
import { hallOnlyPlan } from 'roamwright/geometry/premises/hall-only-plan.js';
import { atDoor } from 'roamwright/geometry/rooms/furniture-groups.js';
import { PLAIN_HOUSE } from '../dress.js';
import { OFFICE } from '../hours.js';

const CLADDING = 0x85796c;

/** The house as `readBuilding` takes it: three storeys, all but the hall behind shut doors. */
export default hallOnlyPlan({
  ...PLAIN_HOUSE,
  name: 'NANOTAM',
  ...{ at: [-170, 193.3], y: 14.2, turn: -0.045 },
  outline: [[-9.2, -48.2], [-3.5, 0], [14.3, 0], [5.6, -43.6], [1.4, -43.4], [0.4, -50.8]], // prettier-ignore
  storeys: [4, 3.7, 3.7],
  hall: [null, -7, 5, null],
  door: { at: [-0.4, 0], wide: 1.7, high: 2.3, leaves: 2, name: 'main', look: { panes: true, of: 'iron' } },
  things: [{ thing: 'beamSeats', count: 3, places: [[2.6, -6.4, 0]] }], // prettier-ignore
  front: {
    wall: { surface: 'panel', colour: CLADDING, wear: 0.25 },
    windows: { band: true, every: 1.8, sill: 1, head: 2.5, panes: [1, 1], bar: 0.09, frame: 0xeeeeea },
    crown: { kind: 'parapet', high: 0.8, surface: 'panel', colour: CLADDING },
  },
});

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 14, boxes: 0.05, units: 6, hoods: 8, seed: 23 },
  things: [
    ...atDoor([-0.4, 0.02, 0], { lamps: false }),
    {
      thing: 'wallName',
      letters: { text: 'N A N O T A M'.replaceAll(' ', '\n'), high: 0.7, lead: 1.25, out: 0.08, color: 0xb3262a },
      y: 6.6,
      places: [[-2.4, 0.05, 0]],
    }, // one letter under another
    {
      thing: 'doorCanopy',
      wide: 3.6,
      deep: 1.8,
      high: 2.7,
      thick: 0.2,
      posts: 0,
      lamps: 2,
      of: 'iron',
      color: 0xeeeeea,
      places: [[-0.4, 0, 0]],
    },
  ],
  ways: [
    {
      line: [
        [-0.4, 2.8],
        [-0.4, 5.4],
        [-4.4, 5.6],
      ],
    },
  ],
  flights: [{ from: [-0.4, 2.55], to: [-0.4, 1.9], y0: -0.32, y1: 0, width: 3.4, steps: 2 }],
};

/** Who is in it and when, for whoever lets people in, as in the other houses. */
export const people = [
  { rooms: ['hall'], use: 'corridor', does: 'walk', many: 3, hours: OFFICE },
  { rooms: ['hall'], use: 'beamSeats', does: 'sit', with: ['phone'], share: 0.3, hours: OFFICE },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [-14, 3.6, 24], look: [2, 5, -4] },
  { name: 'door', eye: [1.4, 1.9, 9], look: [-0.4, 1.8, 0] },
  { name: 'hall', eye: [4.2, 1.7, -1], look: [-2.6, 1.2, -6], fov: 72 },
];
