/**
 * What one who lives in a bedroom has there, by a seed: how full the shelf is, a lamp and a laptop on the desk, prints or small lights over the bed, shoes before
 * it, a soft toy on it, a box on the wardrobe, a rack of clothes to dry. Nobody has all of it, and no two have the same.
 *
 * ```js
 * import { belongings } from 'roamwright/geometry/rooms/belongings.js';
 *
 * const hers = belongings({ seed: 7, left: 2, over: () => ({ against: 'left', along: 0.8 }) });
 * const room = [{ thing: 'bed', against: 'left', along: 0.8, ...hers.bed }, ...hers.walls];
 * ```
 *
 * @level place
 * @need a bedroom that somebody lives in, each its own: a residence, a hotel for long stays, a flat, a barracks
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';

const CARTON = 0xb08d62,
  LIDDED = [0xe6e4de, 0x8f8a80, 0x55606b, 0xc9b28c],
  THROWS = [
    { cloth: 0x5d7088, stripes: [0xd8d4c8, 0x5d7088, 0xd8d4c8] },
    { cloth: 0xa35c4a },
    { cloth: 0xd8cdb8, stripes: [0xa89878] },
    { cloth: 0x51604f, stripes: [0x51604f, 0xc9bd98] },
    { cloth: 0x9a8296 },
    { cloth: 0xc9a660, stripes: [0x7d5a3a, 0xe8e0cc, 0x7d5a3a] },
  ],
  RUGS = [
    { border: 0x4a2a24, cloth: 0x7a3f30 },
    { border: 0x2f3d4d, cloth: 0x51677d, yarn: 0xd6d2c6 },
    { border: 0xb9b2a4, cloth: 0xd8d2c4, yarn: 0x8f8778, lozenges: 3 },
    { border: 0x3a3d40, cloth: 0x85898c, yarn: 0xd0d0cc, fringe: 0 },
    { border: 0x55603f, cloth: 0xb9a878, yarn: 0xe0d8c2, lozenges: 4 },
  ],
  UP = 1.22, // metres over the floor, clear of whoever sits on the bed
  // what one pins or hangs over a bed, each `[how long, at what height, what it is]`
  OVER_BEDS = [
    () => [[0.594, UP, { thing: 'wallSheet' }]],
    () => [[0.9, UP + 0.05, { thing: 'pinnedPrints', told: { wide: 0.9, high: 0.46, across: 5, down: 2 } }]],
    chance => [
      [1.8, UP + 0.72, { thing: 'wallLights', told: { wide: 1.8 } }],
      ...(chance() < 0.5 ? [[0.7, UP, { thing: 'pinnedPrints', told: { wide: 0.7, high: 0.4, across: 3 } }]] : []),
    ],
    () => [[0.62, UP + 0.08, { thing: 'framedPicture', told: { wide: 0.62, high: 0.44 } }]],
    () => [],
  ];

/**
 * @param {object} [o]
 * @param {number} [o.seed=1] Whose things they are.
 * @param {number} [o.left=1.6] How much one has about, 0 to 4: 0 for a place nobody has moved into, of which all stays empty.
 * @param {number} [o.desk=1.2] Metres of the desk they have.
 * @param {number} [o.press=0.8] And of the wardrobe.
 * @param {number} [o.dries=0.07] In what share of the rooms a rack with washing stands by the window; 0 where washing is never seen.
 * @param {(long: number) => { against: string, along: number }} o.over Where on the wall over the bed what is so many metres long has its place, as a use's rows say it.
 * @returns {{ full: number, bed: object, desk: Array, wardrobe: Array, walls: import('./room-uses.js').Placed[], floor: object[], rug: object | null }} How `full` a `boxShelf` is; words
 *   for the row of the bed (`bears`, `down`); what the desk and the wardrobe bear; rows for the wall over the bed; and what stands on the floor, `along` a wall from
 *   the window (1) to the door (0), for the caller to say by which wall; the rack `isByWindow`; and what a `rug` is told, for the middle of the room.
 */
export function belongings({ seed = 1, left = 1.6, desk = 1.2, press = 0.8, dries = 0.07, over }) {
  if (!left) return { full: 0, bed: {}, desk: [], wardrobe: [], walls: [], floor: [], rug: null };
  const chance = mulberry32(seed * 2713 + 17),
    much = Math.min(1, 0.45 + left * 0.25), // one who has little about has less of everything
    has = share => chance() < share * much,
    lamp = has(0.75),
    toy = has(0.3),
    blanket = has(0.5),
    box = has(0.6),
    isDrying = has(dries),
    moved = has(0.2),
    lamplit = chance() < 0.5 ? -1 : 1;
  return {
    full: 0.35 + 0.5 * much * chance() + 0.1 * much,
    bed: {
      bears: [
        ...(toy ? [['softToy', 0.55, -0.5, { high: 0.2 + 0.1 * chance() }]] : []),
        ...(blanket ? [['bedThrow', 0, 0.5 + 0.16 * chance(), { deep: 0.45 + 0.25 * chance(), ...pickR(chance, THROWS) }]] : []),
      ],
      down: {
        many: much,
        of: [['shoePair'], ['shoePair', { high: 0.065, strewn: 0.8 }], ['shoePair', { strewn: 0 }]],
        before: true,
      },
    },
    desk: [
      ...(lamp ? [['armLamp', lamplit * (1 - 0.4 / desk), -0.6, { reach: 0.3, high: 0.42 }]] : []),
      ...(has(0.8) ? [['laptop', -lamplit * 0.12, 0.12]] : []),
    ],
    wardrobe: box
      ? [['storageBox', 0, 0, { wide: Math.min(0.5, press * 0.8), high: 0.18 + 0.1 * chance(), color: pickR(chance, LIDDED) }]]
      : [],
    walls: OVER_BEDS[Math.floor(chance() * OVER_BEDS.length)](chance).map(([long, up, row]) => ({
      ...row,
      ...over(long),
      ...{ up, off: 0.004, flat: true },
    })),
    rug: has(0.8) ? { wide: 0.7, deep: 1.1 + 0.3 * chance(), ...pickR(chance, RUGS) } : null,
    floor: [
      ...(moved ? [{ thing: 'storageBox', along: 0.3, told: { wide: 0.44, deep: 0.34, high: 0.3, lid: 0, color: CARTON } }] : []),
      ...(isDrying
        ? [
            {
              thing: 'clothesHorse',
              isByWindow: true,
              along: 0.5,
              off: 0.16,
              told: { high: 0.84, wide: 0.7, deep: 0.42, hung: 0.4 + 0.4 * chance() },
            },
          ]
        : []),
    ],
  };
}
