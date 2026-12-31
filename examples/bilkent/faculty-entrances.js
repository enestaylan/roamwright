/**
 * The four public fronts of A, H and MA. Heights are above the west foyer. The shared court falls away towards the fountain.
 *
 * @module
 */
import { atDoor } from 'roamwright/geometry/rooms/furniture-groups.js';

const EAST = Math.PI / 2,
  WEST = -EAST,
  INK = 0x181d1a,
  SILVER = 0xe5e6e2,
  BRONZE = 0x756653,
  GOLD = 0xf6dc85,
  TERRACE_PLATE = 0xbcb7b0,
  PORTAL = 0x7a7b7d,
  LINTEL = 0xb5b4b1,
  STEP = { surface: 'granite', colour: 0xc0c2c4 },
  EDGE = { rail: { at: [0], colour: 0x77787a }, cheeks: { width: 0.12, rise: 0.04, ...STEP } },
  PAVED = { surface: 'flags', colour: 0xa9a6a1 }, // the grey slabs before MA
  COURT = [
    [0.5, -38.18],
    [-3.35, -38.18],
    [-3.35, -28],
    [-2.12, -28],
    [-2.1, -30.9],
    [0.8, -31],
  ],
  SOUTH = [
    [19.2, 53.1],
    [25, 53],
    [25.27, 55.7],
    [18.3, 55.7],
    [17.8, 55.2],
    [17.8, 51.7],
  ],
  HUMANITIES = ['FACULTY OF HUMANITIES\nAND LETTERS', 'İNSANİ BİLİMLER\nVE EDEBİYAT FAKÜLTESİ'],
  ECONOMICS = ['FACULTY OF ECONOMICS\nADMINISTRATIVE AND SOCIAL SCIENCES', 'İKTİSADİ, İDARİ VE SOSYAL BİLİMLER\nFAKÜLTESİ'];

// The terrace has the same pair one above the other on the splayed wall, white letters over gold ones.
const faculty = ([english, turkish], place, y, wide, high, metal, color, stroke = 0.125) => {
  const letters = { high: high * 0.12, fit: wide * 0.93, stroke, lead: 1.5, color };
  return {
    thing: 'roomSign',
    plate: { from: 0, wide, high, thick: 0.04, off: 0.055, band: 0.5, color: metal, second: metal },
    name: { ...letters, text: english },
    under: { ...letters, text: turkish },
    y,
    places: [place],
  };
};

const TERRACE = [31.1, -21.33, Math.atan2(2.5, 2)]; // clear of the canopy

/** In the frame of the three wings, as groundAround and layAround take them. */
export const entrances = {
  things: [
    ...atDoor([0.6, -34.9, WEST], { wide: 3, lamps: false }),
    ...atDoor([34.2, -22.7, 0], { lamps: false }),
    ...atDoor([22.1, 53.05, 0], { wide: 5, y: 3.9, lamps: false }),
    ...atDoor([82.7, 43.1, EAST], { wide: 2.5, y: 3.9, lamps: false }),
    // The two plates over the west steps are much paler than the pair on the terrace (south-middle 83 and 84).
    faculty(HUMANITIES, [-3.35, -35.65, WEST], 3.83, 3, 1, 0xa2adb5, BRONZE),
    faculty(ECONOMICS, [-3.35, -30.93, WEST], 3.83, 3, 1, 0xa5bfd7, 0xffffff),
    { thing: 'wallName', letters: { text: 'H', high: 0.34, out: 0.025, color: INK }, y: 3.66, places: [[-3.35, -37.7, WEST]] },
    { thing: 'wallName', letters: { text: 'A', high: 0.34, out: 0.025, color: SILVER }, y: 3.66, places: [[-3.35, -28.6, WEST]] },
    faculty(ECONOMICS, TERRACE, 2.79, 2.3, 0.82, TERRACE_PLATE, 0xffffff, 0.17),
    faculty(HUMANITIES, TERRACE, 1.96, 2.3, 0.82, TERRACE_PLATE, GOLD, 0.17),
    { thing: 'wallName', letters: { text: 'A', high: 0.26, out: 0.02, color: INK }, y: 2.52, places: [[32.47, -22.22, 0]] },
    { thing: 'wallName', letters: { text: 'H', high: 0.26, out: 0.02, color: GOLD }, y: 2.52, places: [[35.86, -22.22, 0]] },
    {
      thing: 'roomSign',
      plate: { from: 0, wide: 5, high: 1, thick: 0.14, band: 0.5, color: LINTEL, second: LINTEL },
      name: { text: 'İŞLETME FAKÜLTESİ', high: 0.18, fit: 4.94, color: SILVER },
      under: { text: 'FACULTY OF BUSINESS ADMINISTRATION', high: 0.18, fit: 4.94, color: SILVER },
      y: 6.81,
      places: [[82.72, 43.1, EAST]],
    },
    { thing: 'climber', wide: 5.2, high: 9.6, y: 3.9, places: [[77.63, 49.8, EAST]] },
  ],
  porches: [
    {
      outline: COURT,
      under: 3.05,
      thick: 1.56,
      surface: 'concrete',
      colour: 0xa9b1b7,
      piers: {
        places: [
          [-2.48, -37.68],
          [-2.69, -30.44],
        ],
        size: [1.1, 0.78],
      },
    },
    {
      outline: [
        [32.2, -22.7],
        [36.1, -22.7],
        [36.1, -22.22],
        [32.2, -22.22],
      ],
      under: 2.45,
      thick: 0.92,
      surface: 'concrete',
      colour: 0xb7b5ab,
    },
    {
      outline: SOUTH,
      y: 3.9,
      under: 2.92, // clear the underside of the ledge behind it
      thick: 1.65,
      climb: { from: [22, 55.7], to: [22, 53.1], high: 0.25 }, // its top slopes back to the wall
      surface: 'render',
      colour: 0x98989a,
      piers: {
        places: [
          [18.52, 54.96],
          [19.08, 53.65],
          [24.94, 53.65],
        ],
        size: [0.42, 0.42],
        round: true,
      },
    },
    {
      outline: [
        [82.6, 40.2],
        [85.08, 40.32],
        [85.08, 46.4],
        [82.7, 46.4],
        [82.7, 46],
      ],
      y: 3.9,
      under: 6.38,
      thick: 0.94,
      surface: 'render',
      colour: 0x948e85,
      piers: { places: [[84.56, 45.95]], size: [0.68, 0.68], round: true },
    },
    // The jambs are darker than the brushed sheet across them (inside 101).
    {
      outline: [
        [82.62, 40.62],
        [82.8, 40.62],
        [82.8, 45.58],
        [82.62, 45.58],
      ],
      y: 3.9,
      under: 2.42,
      thick: 0.97,
      surface: 'metal',
      colour: PORTAL,
      piers: {
        places: [
          [82.72, 40.99],
          [82.72, 45.21],
        ],
        size: [0.14, 0.7],
      },
    },
  ],
  aprons: [
    { outline: COURT, y: 0, ...STEP },
    {
      outline: [
        [-20, -31.4],
        [-9.38, -31.4],
        [-9.38, -38],
        [-8.15, -38],
        [-8.15, -26],
        [-20, -26],
      ],
      y: -2.24,
      surface: 'setts',
      colour: 0xa7a29a,
    },
    {
      outline: [
        [30.2, -20.2],
        [32.2, -22.7],
        [36.1, -22.7],
        [38, -22.7],
        [38, -18.54],
        [30.2, -18.54],
      ],
      y: 0,
      surface: 'flags',
      colour: 0xa3a4a6,
    },
    {
      outline: [
        [30.4, -17.4],
        [38, -17.4],
        [38, -15.9],
        [30.4, -15.9],
      ],
      y: -0.42,
      surface: 'flags',
      colour: 0xa3a4a6,
    },
    {
      outline: [
        [85.9, 40.4],
        [86.4, 40.4],
        [86.4, 45.8],
        [85.9, 45.8],
      ],
      y: 3.6,
      surface: 'flags',
      colour: 0xb6b4b5,
    },
    // Before MA's door the forecourt lies open to the avenue as broad as its steps, with a seat's room to the south of them (south-middle 49).
    {
      outline: [
        [86.4, 40.2],
        [87.6, 40.2],
        [87.6, 48.6],
        [86.4, 48.6],
      ],
      y: 3.6,
      ...PAVED,
    },
    { outline: SOUTH, y: 3.9, ...STEP },
    {
      outline: [
        [10.2, 53.25],
        [12, 53.25],
        [12, 57.8],
        [10.2, 57.8],
      ],
      y: 3.48,
      surface: 'flags',
      colour: 0xd9dadd,
    },
    {
      outline: [
        [82.4, 51],
        [85, 51],
        [85, 52.8],
        [82.4, 52.8],
      ],
      y: 3.6,
      surface: 'flags',
      colour: 0xb6b4b5,
    },
    {
      outline: [
        [82.4, 46.02],
        [82.73, 45.65],
        [85.1, 45.65],
        [85.1, 46.6],
        [82.4, 46.6],
      ],
      y: 3.9,
      ...STEP,
    },
    {
      outline: [
        [15, 56.95],
        [25.35, 56.95],
        [25.35, 59.3],
        [15, 59.3],
      ],
      y: 3.48,
      surface: 'flags',
      colour: 0xd9dadd,
    },
  ],
  // The access guide records both ramps. The lengths and the exact turns at their feet are inferred.
  ramps: [
    { from: [12, 54.1], to: [17.8, 54.1], width: 1.6, y0: 3.48, y1: 3.9, rail: { colour: 0x77787a }, ...STEP },
    { from: [83.25, 51], to: [83.25, 46.6], width: 1.6, y0: 3.6, y1: 3.9, rail: { colour: 0xc3c3c4 }, ...STEP },
  ],
  flights: [
    // The land lies a storey under MA's lowest floor at the kerb, so the way in from the avenue climbs. Told first: the two steps at the door lie on its landing.
    {
      from: [92, 43.1],
      to: [87.6, 43.1],
      y0: 1.1,
      y1: 3.6,
      meets: true, // the pavement falls along its foot
      width: 5.8,
      steps: 17,
      ...EDGE,
      ...PAVED,
      rail: { at: [0, 1], colour: 0xc3c3c4 },
    },
    {
      from: [-8.15, -33],
      to: [-3.35, -33],
      y0: -2.24,
      y1: 0,
      width: 10,
      steps: 16,
      surface: 'granite',
      colour: 0xd4dfe6,
      rail: { at: [0.5], bars: 1, colour: 0x69707b, high: 0.93 },
      cheeks: { width: 0.18, rise: 0.24, surface: 'concrete', colour: 0xb1b1b0 },
    },
    { from: [34.2, -17.4], to: [34.2, -18.54], y0: -0.42, y1: 0, width: 7.5, steps: 3, ...EDGE, surface: 'flags', colour: 0xa3a4a6 },
    { from: [21.8, 56.95], to: [21.8, 55.7], y0: 3.48, y1: 3.9, width: 6.8, steps: 3, ...EDGE, ...STEP },
    {
      from: [85.9, 43.1],
      to: [85.1, 43.1],
      y0: 3.6,
      y1: 3.9,
      width: 5.4,
      steps: 2,
      ...EDGE,
      ...STEP,
      colour: 0xb6b4b5,
      rail: { at: [1], colour: 0xc3c3c4 },
    },
  ],
};
