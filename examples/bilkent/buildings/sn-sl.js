/**
 * SN and SL, the low laboratories south of SA: two storeys of pale render under flat roofs. Shut to visitors but for their entrance halls. Their outlines are from
 * OpenStreetMap (© OpenStreetMap contributors, ODbL); the doors face the path between them and SA, which with both halls is a guess.
 *
 * @module
 */
import { atDoor } from 'roamwright/geometry/rooms/furniture-groups.js';
import { hallOnlyPlan } from 'roamwright/geometry/premises/hall-only-plan.js';
import { PLAIN_HOUSE } from '../dress.js';
import { OFFICE } from '../hours.js';

const RENDER = 0xd6d0c2,
  common = {
    turn: -0.045,
    storeys: [3.8, 3.5],
    front: {
      wall: { surface: 'render', colour: RENDER, wear: 0.06 },
      windows: { every: 3, width: 1.7, sill: 1, head: 2.4, panes: [2, 1] },
      crown: { kind: 'parapet', high: 0.6, surface: 'render', colour: RENDER, wear: 0.25 },
    },
  },
  door = { wide: 1.6, high: 2.3, leaves: 2, name: 'main', look: { panes: true, of: 'iron' } };

const narrowHouse = hallOnlyPlan({
  ...PLAIN_HOUSE,
  ...{ ...common, name: 'SN', at: [-83.5, 198.7], y: 8.2 },
  outline: [[5.4, 0], [5.5, 10], [6.2, 18.4], [6.2, 22.5], [-5.2, 22.7], [-5.3, 0]], // prettier-ignore
  hall: [null, null, null, 6],
  door: { ...door, at: [0, 0] },
  things: [{ thing: 'beamSeats', count: 3, places: [[3.6, 5.5, Math.PI]] }], // prettier-ignore
});

const longHouse = hallOnlyPlan({
  ...PLAIN_HOUSE,
  ...{ ...common, name: 'SL', at: [-60, 200], y: 8 },
  outline: [[-14.5, 9.8], [-14.3, 18.2], [-11.8, 18.1], [-11.8, 25.3], [19.5, 25.2], [19.4, 18.4], [24.2, 18.3], [24.1, 0], [-14.5, 0]], // prettier-ignore
  hall: [-4, null, 4, 7],
  door: { ...door, at: [0, 0] },
  things: [{ thing: 'beamSeats', count: 3, places: [[2.4, 6.4, Math.PI]] }], // prettier-ignore
});

/** Both houses as `readBuilding` takes them, SN and then SL: all but their halls behind shut doors. */
export default [narrowHouse, longHouse];

// The way from the path to either door; SL's comes up steps, for the land falls away before it.
const LAID = {
  SN: {
    ways: [
      {
        line: [
          [0, -10.4],
          [0, 0],
        ],
      },
    ],
  },
  SL: {
    ways: [
      {
        line: [
          [0, -10.6],
          [0, 0],
        ],
        width: 2.4,
      },
    ],
    flights: [{ from: [0, -8.6], to: [0, -2.9], y0: -3.18, y1: 0, width: 2.4, steps: 20, surface: 'concrete', colour: 0xb4afa3, rail: { at: [0, 1] } }], // prettier-ignore
  },
};

/** What stands outside either, SN's first, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = ['SN', 'SL'].map(text => ({
  ...LAID[text],
  services: { pipes: 14, boxes: 0.08, units: 3, hoods: 5, seed: text === 'SN' ? 31 : 37 },
  things: [
    ...atDoor([0, -0.02, Math.PI], { lamps: false, bins: 3 }),
    { thing: 'wallName', letters: { text, high: 0.5, out: 0.04, color: 0x4a4642 }, y: 2.6, places: [[-2.2, -0.02, Math.PI]] },
    { thing: 'doorCanopy', wide: 3, deep: 1.4, high: 2.6, thick: 0.18, posts: 0, lamps: 1, color: RENDER, places: [[0, 0, Math.PI]] },
  ],
}));

/** Who is in it and when, for whoever lets people in, as in the other houses. */
export const people = [
  { rooms: ['hall'], use: 'corridor', does: 'walk', many: 3, hours: OFFICE },
  { rooms: ['hall'], use: 'beamSeats', does: 'sit', with: ['phone'], share: 0.3, hours: OFFICE },
];

/** Where one sees it best, SN's first: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  [
    { name: 'front', eye: [-12, 1, -16], look: [2, 3, 2] },
    { name: 'hall', eye: [-3.6, 1.7, 1], look: [3.6, 1.2, 5.4], fov: 72 },
  ],
  [
    { name: 'front', eye: [-22.7, 1.5, -15], look: [4, 3, 4] },
    { name: 'hall', eye: [-3.4, 1.7, 0.9], look: [3, 1.2, 6], fov: 72 },
  ],
];
