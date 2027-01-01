/**
 * Permanent lights in the concert and night photographs (23, 24, 30).
 * The towers have different lamps. The loggias are lit up into their coffers.
 * @module
 */
import { AT, HOUSE, LEVELS } from './figures.js';

const { plaza, loggia } = LEVELS,
  COOL = 0xe6eff8,
  BLUE = 0x8bcaff,
  IVORY = 0xffe2b7,
  PEARL = 0xffd8a9,
  AMBER = 0xffc37a,
  HONEY = 0xffbf16,
  SPOT = 0xfff9ee;

/** Downlights, a beam from the lip of the canopy into the recess and a warm reflection from the boards. */
export const STAGE = [
  { at: [HOUSE.stage.apron, 11.2, 0], to: [HOUSE.stage.apron, LEVELS.stage, 0], colour: SPOT, reach: 18, spread: 0.69, strength: 11.8 },
  { at: [3.8, 8.1, 0], to: [4, LEVELS.stage, 0], colour: SPOT, reach: 14, spread: 1, strength: 4.8 },
  { at: [-8.5, 11.2, 0], to: [HOUSE.recess.back, 4, 0], colour: IVORY, reach: 22, spread: 0.53, strength: 8.6 },
  { at: [-2, LEVELS.stage, 0], to: [1, 10, 0], colour: HONEY, reach: 16, spread: 1.12, strength: 3.1 },
];

/** Each lamp on the court and the beam it throws, in the same frame as the walls. */
export const FOOTLIGHTS = [-1, 1].flatMap(side => [
  ...[6.4, 14.1].map(z => {
    const tower = z > 10;
    return {
      fitting: { x: 23, y: plaza, z: z * side, yaw: -Math.PI / 2, wide: 0.42, room: [0.44, 0.3], high: 0.4 },
      beam: {
        at: [23, plaza + 0.28, z * side],
        to: [HOUSE.tower.x1, plaza + (tower ? 1.9 : 5), (tower ? 12.4 : 7.6) * side],
        colour: tower ? (side > 0 ? BLUE : COOL) : IVORY,
        strength: tower ? 16.5 : 0.85,
        spread: tower ? 0.76 : 0.46,
        reach: tower ? 4.6 : 6,
      },
    };
  }),
  ...[
    [18.6, plaza + 0.45],
    [24.1, plaza + 0.45],
    [29.8, loggia],
    [35.4, loggia],
  ].map(([z, y]) => ({
    fitting: { x: 15.45, y, z: z * side, yaw: Math.PI / 2, wide: 0.2 },
    beam: {
      at: [15.45, y + 0.15, z * side],
      to: [16.2, HOUSE.loggia.low, z * side],
      colour: PEARL,
      strength: 3.4,
      spread: 0.55,
      reach: 16,
    },
  })),
]);

const placed = ([x, y, z]) => [AT.x + x, AT.y + y, AT.z + z];
const inCampus = ({ at, to, ...lamp }) => ({ ...lamp, at: placed(at), to: placed(to) });

// The pale apron reflects light back into the faces of the players on both sides of the conductor.
const APRON = [-1, 1].map(side => ({
  at: [HOUSE.stage.apron, LEVELS.stage + 0.8, side * 5],
  to: [0, LEVELS.stage + 1.3, 0],
  colour: IVORY,
  strength: 3.6,
  spread: 1.08,
  reach: 14,
}));

/** The wings and the foyer are behind walls. Keep the light on people inside the open bowl. */
export const PLAYERS = {
  floods: [...STAGE, ...APRON].map(inCampus),
  bounds: [placed([-HOUSE.stage.radius, 0, -HOUSE.stage.radius]), placed([HOUSE.stage.plane, HOUSE.recess.high, HOUSE.stage.radius])],
};

/** Light reflected up through the hanging strips and the net above the towers. */
export const REFLECTED = [-1, 1].map(side =>
  inCampus({
    at: [-4, 12, side * 9],
    to: [-8, 25, side * 14],
    colour: AMBER,
    strength: 6,
    spread: 1.1,
    reach: 32,
  }),
);

// The strips intercept some of the light before it reaches the stretched skin.
export const FILTERED = REFLECTED.map(beam => ({ ...beam, strength: beam.strength * 0.48 }));
