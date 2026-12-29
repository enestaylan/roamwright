/**
 * The walls of light: on which side of which house they hang, how high and how wide, as they do in the square. What they show is made up: names,
 * pictures and news are of this world alone.
 * @module
 */
import { arcLine } from 'roamwright/geometry/towns/screen-walls.js';
import { frontFlags } from 'roamwright/geometry/towns/front-flags.js';
import { tallSigns } from 'roamwright/geometry/towns/tall-sign.js';
import { HOUSES } from './map.js';
import { houses } from './towers.js';

// The high panels over the small shop boards and the foot of the northern stack carry panoramas,
// leaving the wares and the theatre bills to the other panels on the same front.
const GLIDES = ['city', 'lights', 'sea', 'flight', 'shoal', 'shapes', 'rise'],
  THINGS = ['thing', 'pour', 'words', 'stage', 'roll', 'sparks'],
  UPRIGHT = ['thing', 'pour', 'land', 'stage', 'roll'],
  LARGE = ['city', 'thing', 'shoal', 'words', 'sparks', 'flight', 'rise'],
  // At the crossing these two rows fill the same view. The theatre bills face the drinks and window displays.
  BILLS = ['stage', 'roll', 'words', 'silk', 'bars', 'lights'],
  DISPLAYS = ['thing', 'land', 'bottle', 'pour', 'sparks'],
  NEWS = { run: 3.2, colours: 6 };

// The front of a house from one corner of its outline to another, and past the last to the first again.
function front(name, first, last) {
  const { footprint } = houses[HOUSES.findIndex(([known]) => known === name)],
    many = footprint.length,
    corners = ((last - first + many) % many) + 1;
  return Array.from({ length: corners + 1 }, (_, i) => footprint[(first + i) % many]);
}

// The pale tower's corner at 45th Street, straight over the notch in its outline.
const CORNER = [...front('fins', 5, 5), [-29.9, 0], [-62.1, -17.6]];

/** The screens. A row's `span` is counted in metres along its front. */
export const screens = [
  // the narrow tower: four in a stack, one over the other, and what its long sides carry
  { line: front('wedge', 1, 1), up: [13, 108], cells: [1, 4], gap: 0.9, show: { shots: UPRIGHT, hold: 9 } },
  { line: front('wedge', 1, 1), up: [5, 11.8], show: { shots: ['words', 'thing'], hold: 5 } },
  { line: front('wedge', 2, 2), span: [0.6, 15], up: [7, 34], show: { shots: UPRIGHT } },
  { line: front('wedge', 0, 0), span: [-17, -0.8], up: [7, 31], cells: [1, 2], show: { shots: THINGS } },
  { line: front('wedge', 2, 2), span: [0.4, 22], up: [4.7, 5.9], out: 0.7, show: NEWS },

  // the south-west: a drum at the corner, and an upright one over it
  { line: front('curved', 21, 0), span: [14, 48], up: [8, 25], show: { shots: LARGE, hold: 10 } },
  { line: front('curved', 23, 0), span: [4, 22], up: [27, 52], show: { shots: UPRIGHT } },
  { line: front('curved', 21, 23), span: [0, 13.4], up: [6, 17], show: { shots: THINGS } },

  // the clock tower keeps its stone: two low ones only
  { line: front('brick', 1, 1), span: [4, 24], up: [6.2, 13], cells: [2, 1], show: { shots: ['words', 'thing'], hold: 7 } },
  { line: front('brick', 1, 1), span: [38, 57], up: [6.2, 16], show: { shots: ['stage', 'land', 'pour'] } },

  // the pale tower: a band, and a tall one round the corner of 45th Street
  { line: front('fins', 5, 5), out: 0.8, span: [1, 30], up: [8.5, 19], cells: [3, 1], show: { shots: BILLS, hold: 7 } },
  { line: CORNER, span: [32, 65], out: 0.8, up: [8, 24], show: { shots: LARGE, hold: 11 } },
  { line: CORNER, span: [1, 65], up: [6.7, 7.8], out: 1, show: NEWS },

  // the hotel: the longest, in one bowed sheet, and a row of small ones under it
  { line: front('hotel', 2, 10), span: [5, -0.5], out: 1.3, up: [12, 32], show: { shots: ['city', 'roll', 'sea', 'thing', 'sparks'], hold: 12 } },
  { line: front('hotel', 2, 10), span: [5, -0.5], out: 1.3, up: [5.4, 10.8], cells: [8, 1], show: { shots: [...THINGS, 'land', 'shoal', 'flight'], hold: 6 } },

  // the old houses behind their boards, and a frame of steel over the corner of 46th Street
  { line: front('old1', 0, 0), span: [-15, -0.6], up: [6, 17], show: { shots: ['stage', 'thing', 'roll'] } },
  { line: front('old1', 1, 1), out: 0.9, up: [5.6, 18.5], show: { shots: ['land', 'silk', 'bars'] } },
  { line: front('old1', 0, 1), span: [-24, -5], up: [21, 46], cells: [1, 2], lattice: 19.5, show: { shots: GLIDES } },
  { line: front('old2', 0, 0), out: 0.9, up: [5.6, 18], show: { shots: ['thing', 'rise', 'roll'], hold: 6 } },
  { line: front('old3', 0, 0), out: 0.9, up: [5.2, 17], cells: [2, 2], show: { room: [0, 0.8], shots: ['bottle', 'stage', 'thing', 'words', 'silk'], hold: 9 } },
  { line: front('old4', 0, 0), up: [5.2, 15], show: { shots: ['stage', 'bars'], hold: 5 } },
  { line: front('slim', 5, 5), up: [6, 29], show: { shots: UPRIGHT } },

  // the north end: a stack that looks down the square
  { line: front('north', 2, 4), span: [7, 24], out: 1, up: [7, 17], show: { shots: GLIDES, hold: 9 } },
  { line: front('north', 3, 3), up: [18.6, 56], cells: [1, 4], gap: 0.7, lattice: 18, show: { shots: THINGS, hold: 8 } },

  // 47th Street: round one corner and folded over the other
  { line: front('corner47', 2, 4), span: [9, 38], up: [18, 36], show: { shots: GLIDES, hold: 10 } },
  { line: front('corner47', 3, 4), span: [10, 28], up: [5.6, 12], cells: [2, 1], show: { shots: THINGS } },
  { line: front('dusk', 3, 0), span: [6, 54], up: [9.5, 46], show: { shots: LARGE, hold: 11 } },

  // the east side, from 47th Street down
  { line: front('beige', 3, 3), span: [1, 16.5], up: [13, 37], show: { room: [0.28, 1], shots: UPRIGHT } },
  { line: front('stack', 3, 0), span: [3.5, 21], up: [18.2, 48], cells: [1, 3], gap: 0.6, lattice: 17, show: { shots: THINGS } },
  { line: front('stack', 3, 0), span: [1, 26], up: [5.4, 15.6], show: { shots: ['thing', 'roll', 'flight', 'pour'] } },
  { line: front('gifts', 0, 1), span: [14, 38.6], up: [5.4, 15], cells: [2, 1], show: { shots: ['stage', 'shapes', 'thing', 'sparks'], hold: 6 } },
  { line: front('mast', 7, 7), span: [1, 53], up: [6.5, 18.6], cells: [6, 1], gap: 0.8, show: { shots: [...THINGS, 'city'] } },
  { line: front('long', 1, 1), span: [1, 51], up: [6.2, 17.5], cells: [4, 1], show: { shots: DISPLAYS, hold: 7 } },
  { line: front('black', 5, 0), span: [22, 66], up: [8.4, 21], show: { shots: LARGE, hold: 10 } },
  { line: front('black', 5, 0), span: [22, 98], up: [5.6, 6.9], out: 0.6, show: NEWS },
  { line: front('black', 0, 0), span: [30, 59], up: [8.4, 21], cells: [2, 1], show: { shots: THINGS } },

  // the drum at 43rd Street, with its windows left free
  { line: arcLine([-42, 183], 9, 0, Math.PI * 2 - 0.02), up: [10, 40], holes: { size: 1.5, apart: [4.7, 5] }, show: { shots: ['silk', 'shapes', 'lights'], hold: 9 } },
]; // prettier-ignore

/** The names on them: shops, drinks, shows and lines of ships that are nowhere else. */
export const words = [
  ...['OROLO', 'Tansy & Finch', 'QUILLON', 'Brindlecup', 'PEPPERKITE', 'Marlowhite', 'SOLVANNE', 'Mosswick', 'COBALT HARE'],
  ...['Ondelay', 'The Last Ferry', 'MIDNIGHT ORCHARD', 'Paper Moons', 'HALLORAY', 'Zephyrette', 'LUMENADE', 'Fig & Ferrow'],
  ...['TALL ORDER', 'Saltmarsh', 'NINE BRIDGES', 'Wrenfield', 'KESTRALE', 'Honeygate', 'BIG SMALL HOURS', 'Velouria Bay', 'DUNMORROW'],
  ...[
    'Almond & Ash',
    'VANTERRE',
    'Pocketful',
    'THE GLASS ORCHARD',
    'Merrivane',
    'OKTAVELLE',
    'Sunday Tailors',
    'HARROWGATE',
    'Plum Season',
  ],
  ...['NORTHLING', 'Bellwillow', 'CINDERWICK', 'Juniper Row', 'A NIGHT IN TEAL', 'Larkhouse', 'ZEPPALINE', 'Copper Wren', 'TIDEMARROW'],
  ...[
    'Moth & Lantern',
    'VOLARE NINE',
    'Gingerly',
    'THE UNDERSTUDY',
    'Pellegrove',
    'SUNDRY & ROOK',
    'Hazelwick',
    'ELEVEN SWANS',
    'Kitefellow',
  ],
];

/** What runs round the houses. */
export const lines = [
  'Rain by nightfall, clear over the harbour',
  'The last ferry leaves at midnight',
  'Bakers win the bridge race for the third year',
  'Lost: one brown hat, 45th Street',
  'New moon on Thursday, bring a lamp',
  'The orchestra plays in the park at eight',
];

/** Tall signs in glass tubes between the screens, rows for `placeThings`. */
export const tall = tallSigns(houses, {
  names:
    'JAZZ DINER ARCADE HOTEL HATS REVUE TAILOR LOUNGE CAFE BILLIARDS RECORDS THEATRE GRILL PIANO BOWLING NOODLES COMEDY OYSTERS BALLROOM TOBACCO DANCE CHOPS MAGIC PIES'.split(
      ' ',
    ),
  ...{ every: 28, seed: 4, beside: screens },
});

/** Flags on the fronts that no screen covers: the country's, and those of theatres and hotels nobody owns. */
export const flags = {
  rows: frontFlags(houses, {
    ...{
      every: 26,
      kinds: ['striped', 'disc', 'striped', 'halves'],
      seed: 6,
      beside: [
        ...screens,
        ...tall.map(({ x, z, ax, az, high }) => ({
          line: [
            [x, z],
            [x + ax * 1.6, z + az * 1.6],
          ],
          up: [2, 6 + high],
        })),
      ],
    },
    colours: [[0x9c1c28, 0xe9e5da, 0x20305c], [0x14523f, 0xe8d9a8, 0xb98a2e], [0x9c1c28, 0xe9e5da, 0x20305c], [0x2a1d4a, 0xd8a63a, 0xe9e5da]], // prettier-ignore
  }),
  wind: [-1.2, 1.7],
};
