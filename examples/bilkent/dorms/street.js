/**
 * On 1608. Cadde the street rises faster than the floors of 71–74. The counts at 71 and 72 are visible in
 * dorms/91–92. The falls to 73 and 74 are estimated from the rails and doors in dorms/93–95.
 * @module
 */
import { STREET_DOOR } from '../data/stepped-rooms.js';
/** Grey metal on the upper three approaches (dorms/92–95). */
export const RAIL = 0x757e72;
const WHITE = 0xd0cec7;

const [DOOR_X] = STREET_DOOR.at,
  MARBLE = { surface: 'granite', colour: 0xa29890, wear: 0.38 },
  PAVING = { surface: 'flags', colour: 0xb4afa7 },
  BED = { surface: 'soil', colour: 0x82755e, wear: 0.55, blend: 5 },
  HAND = { colour: RAIL, thick: 0.05, bars: 1 },
  CHEEK = { width: 0.18, rise: 0.12, colour: 0xc6b585 },
  DRAIN = { surface: 'drain', seed: 24, colour: 0x464848, y: 0.003 },
  TROUGH = {
    thing: 'planter',
    wide: 1.12,
    deep: 0.38,
    high: 0.42,
    box: { color: WHITE, wall: 0.045, rim: 0.018 },
    plant: { shape: 'box', wide: 1, deep: 0.27, high: 0.18, stem: 0, leaf: 0x647047, long: 0.04 },
  };

/** The painted tube beside the stair and along the landing of 71. */
export const OCHRE = 0xb08b65;

// The cross walk is behind the parked cars (dorms/149). Its two bends clear the corners of the lot.
// These lines are also used by the walkers, all in the frame of 72.
const NORTH = [[-11.51,-19.44],[-8.15,-19.44],[-8.15,-16.75],[11.4,-16.75]],
  SOUTH = [[11.4,-16.75],[21.8,-16.75],[22.65,-17.5],[22.65,-23.9],[24.7,-25.3],[34.13,-25.3]]; // prettier-ignore

/** Paths from the bottom of the flight at 71 past 72 to the high end of the ramp at 73. */
export const PARK_WALKS = [NORTH, SOUTH].map(line => ({ ...PAVING, line, width: 1.36 }));

/** The footpath follows the bend of the kerb from the ramp at 73 to the upper landing walk at 74. */
export const KERB_WALK = { ...PAVING, width: 2.2, line: [[DOOR_X,-25.3],[18,-26.7],[23,-28.4],[30,-31],[34.22,-31.2]] }; // prettier-ignore

// The hillside behind the projecting bays rises above the sills of the last two houses.
// Set the planting beds back into it, stepping up at the party wall.
const WEST = [
  { ...BED, outline: [[5.65,0],[5.65,4.8],[17.1,4.8],[17.1,0],[16.1,0],[16.1,3.8],[6.65,3.8],[6.65,0]] },
  { ...BED, outline: [[17.1,0],[17.1,1],[22.8,1],[22.8,0]] },
]; // prettier-ignore

// The ground kit lays the level stone between the inner end of each flight and the door.
const FIRST = {
  ...MARBLE,
  from: [DOOR_X, -18.67],
  to: [DOOR_X, -15.7],
  width: 5.4,
  steps: 9,
  y0: -1.35,
  y1: 0,
  cheeks: { ...CHEEK, rise: 0.04 },
  rail: { ...HAND, colour: OCHRE, at: [0, 1] },
  asBuilt: 'dorms/91',
};
const SECOND = {
  ...MARBLE,
  from: [DOOR_X, -16.07],
  to: [DOOR_X, -15.14],
  width: 4.7,
  steps: 3,
  y0: -0.42,
  y1: 0,
  rail: HAND,
  cheeks: { ...CHEEK, width: 0.1, rise: 0.06 },
};
const SLOPE = {
  ...MARBLE,
  from: [DOOR_X, -24.45],
  to: [DOOR_X, -16.6],
  width: 4.8,
  y0: 0.62,
  y1: 0,
  rail: { ...HAND, at: [0, 1] },
  wall: { high: 0.12, colour: CHEEK.colour },
};
const LAST = {
  ...MARBLE,
  from: [DOOR_X, -20.15],
  to: [DOOR_X, -17.7],
  width: 5,
  steps: 7,
  y0: 1.12,
  y1: 0,
  rail: { ...HAND, at: [0.5] },
  cheeks: { ...CHEEK, rise: 0.08 },
  asBuilt: 'dorms/95',
};

/** Each way ends at the kerb or the footpath along the back of the parked cars. */
export const STREET = [
  {
    number: 71, at: [-47.4,523.8], turn: -1.6718, y: 33.32, out: -26.4,
    way: { from: FIRST.from, width: 4.8 },
    around: {
      flights: [FIRST],
      aprons: [
        { ...MARBLE, y: FIRST.y0, outline: [[14.28,-15],[14.28,-18.67],[16,-18.67],[16,-15]] },
        { ...PAVING, y: FIRST.y0, meet: [16,-16.75,22,-16.75], outline: [[16,-15],[16,-17.4],[22,-17.4],[22,-14.25],[19.3,-14.25],[19.3,-15]] },
        { ...PAVING, y: FIRST.y0, outline: [[8.5,-18.67],[8.5,-20.35],[15.55,-20.35],[15.55,-18.67]] },
      ],
    },
  },
  {
    number: 72, at: [-49.7,546.5], turn: -1.6766, y: 34.61, out: -16.75,
    way: { from: SECOND.from, width: 4.7 },
    around: {
      flights: [SECOND, {
        ...SECOND, from: [14.49,-16.07], to: [14.49,-14.78], width: 1.25,
        landings: [{ after: 1, long: 0.42 }], asBuilt: 'dorms/92', rail: { ...HAND, at: [0] }, cheeks: { ...CHEEK, sides: [-1], width: 0.08 },
      }],
      ways: PARK_WALKS,
      // Follow the slant of the parking bay up to the stair. A gap here exposes the lower bank behind the kerb.
      aprons: [
        { ...PAVING, y: SECOND.y0, meet: [7.8,-16.75,3.8,-16.75], outline: [[3.8,-15],[3.8,-17.397],[7.8,-17.436],[7.8,-15]] },
        { ...PAVING, y: SECOND.y0, meet: [15.2,-16.75,19.2,-16.75], outline: [[15.2,-15],[15.2,-17.4],[19.2,-17.4],[19.2,-15]] },
        { ...MARBLE, y: SECOND.y0, outline: [[7.8,-15.22],[7.8,-17.436],[8.95,-17.448],[8.95,-15.22]] },
        { ...MARBLE, y: SECOND.y0, outline: [[8.95,-16.07],[8.95,-17.448],[15.2,-17.4],[15.2,-16.07]] },
      ],
      things: [{ ...TROUGH, y: SECOND.y0, places: [[8.56,-15.88,Math.PI/2]] }],
    },
  },
  {
    number: 73, at: [-52.1,569.1], turn: -1.6766, y: 36.15, out: -27.65,
    way: { from: SLOPE.from, width: 4.8 },
    around: {
      ramps: [SLOPE],
      ways: [KERB_WALK],
      aprons: [
        ...WEST,
        { ...BED, outline: [[19.3,-13.7],[19.3,-15],[22.8,-15],[22.8,-13.7]] },
        { ...PAVING, y: SLOPE.y0, meet: [8.8,-25.3,5,-25.3], outline: [[5,-24.45],[5,-25.95],[8.8,-25.95],[8.8,-24.45]] },
        { ...PAVING, y: SLOPE.y0, meet: [14,-25.3,17.8,-25.3], outline: [[14,-24.45],[14,-26.8],[17.8,-27.7],[17.8,-25.5]] },
        { ...MARBLE, outline: [[2,-15],[2,-16.6],[20.8,-16.6],[20.8,-15]] },
        { ...MARBLE, outline: [[7.6,-13.7],[7.6,-16.6],[15.2,-16.6],[15.2,-13.7]] },
        { ...DRAIN, outline: [[2,-16.25],[2,-16.49],[9,-16.49],[9,-16.25]] },
        { ...DRAIN, outline: [[13.8,-16.25],[13.8,-16.49],[20.8,-16.49],[20.8,-16.25]] },
        { ...MARBLE, y: SLOPE.y0, outline: [[8.8,-24.45],[8.8,-25.95],[14,-26.28],[14,-24.45]] },
        { surface: 'cloth', colour: 0x803c42, y: SLOPE.y0 + 0.01, outline: [[10.45,-24.48],[10.45,-25.45],[12.35,-25.45],[12.35,-24.48]] },
      ],
      things: [{ ...TROUGH, places: [[9.35,-15.9,Math.PI/2],[13.45,-15.9,Math.PI/2]] }],
    },
  },
  {
    number: 74, at: [-54.4,591.8], turn: -1.6766, y: 38.2, out: -33.6,
    way: { from: LAST.from, width: 4.2 },
    around: {
      flights: [LAST],
      aprons: [
        ...WEST,
        { ...BED, outline: [[0,0],[0,1],[5.65,1],[5.65,0]] },
        { ...BED, outline: [[22.8,1],[23.8,1],[23.8,-15.95],[16.2,-15.95],[16.2,-15],[19.3,-15],[19.3,-13.7],[22.8,-13.7]] },
        // Keep the standing space behind both rails paved so trees grow only outside it.
        { ...PAVING, y: LAST.y0, outline: [[6.6,-17.7],[6.6,-20.15],[8.72,-20.15],[8.72,-17.7]] },
        { ...PAVING, y: LAST.y0, outline: [[14.08,-17.7],[14.08,-20.15],[16.2,-20.15],[16.2,-17.7]] },
        { ...MARBLE, outline: [[6.6,-15],[6.6,-17.7],[16.2,-17.7],[16.2,-15]] },
        { ...MARBLE, y: LAST.y0, outline: [[7,-20.15],[7,-22.6],[15.8,-22.6],[15.8,-20.15]] },
        { ...PAVING, y: LAST.y0, meet: [DOOR_X,-22.6,DOOR_X,-30.9], outline: [[9.3,-22.6],[9.3,-31],[13.5,-31],[13.5,-22.6]] },
      ],
      things: [{
        thing: 'plantBowl', wide: 0.84, deep: 0.84, high: 0.68, y: LAST.y0,
        box: { wide: 0.84, high: 0.68, foot: 0.88, belly: 0.08, color: WHITE, band: 0xc5c2bc },
        plant: { high: 0.32, wide: 0.72 }, places: [[7.95,-21.08],[14.85,-21.08]],
      }],
    },
  },
]; // prettier-ignore
