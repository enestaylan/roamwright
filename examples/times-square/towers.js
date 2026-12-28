/**
 * How the houses of the square are built: what `map.js` leaves open of each. A house without a row here is built as one of its height and age is
 * in this city.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { houseLook } from 'roamwright/geometry/towns/city-building.js';
import { planSkyline } from 'roamwright/geometry/towns/skyline.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { FAR_TOWERS, HOUSES, STREETS } from './map.js';

const TODAY = 2026,
  KERB = 0.15, // metres the pavements lie over the roadways
  SIDES = { s: 'street', c: 'court', p: 'party' },
  // what stands opposite a side, metres: the canyon of an avenue, and a yard
  VIEWS = { street: { gap: 26, rise: 48 }, court: { gap: 7, rise: 24 }, party: { gap: 60, rise: 0 } };

const SHOPS = { ground: 6, grounds: [['shop', 1]] }; // at the foot of what stands on the square
const metal = (...colours) => ['metal', colours],
  dark = { like: 'glass', walls: [metal(0x3a4145, 0x343a3e)], trim: metal(0x24292c), frames: [0x191c1f], setbacks: 0 },
  light = { like: 'glass', walls: [metal(0x9aa1a3, 0x868e92)], trim: metal(0xb4b9ba), frames: [0x7e8688], setbacks: 0 },
  brown = { like: 'walkup', walls: [['brick', [0x7a5542, 0x6b4a3a]]], extras: { fireStair: 0 } };

// The ways of building of the houses that have a name in the map file, with their use and the year that the map does not know.
const NAMED = {
  wedge: { style: { ...dark, like: 'ribbon', walls: [metal(0x25282b)], trim: metal(0x111315), frames: [0x1a1c1e] } },
  brick: { style: { like: 'bank', walls: [['brick', [0xb79f82]]], trim: ['stone', [0xd2c8b2]], setbacks: 0, extras: {} } },
  fins: { style: { ...SHOPS, like: 'bank', walls: [['stone', [0xbdb6a8]]], trim: ['stone', [0xb4ad9f]], window: { kind: 'plate', share: [0.8, 0.84], height: 0.86, reveal: 0.34 }, frames: [0x24282a], top: 'cap', setbacks: 0, extras: {} } },
  hotel: { style: { ...SHOPS, like: 'lattice', walls: [['concrete', [0x77716a, 0x6e6963]]], trim: ['concrete', [0x8a847b]], frames: [0x1d2022] } },
  drum: { style: { ...SHOPS, like: 'bank', walls: [['stone', [0xb9b4a9]]], trim: metal(0x8a9092), window: { kind: 'plate', share: [0.84, 0.88], height: 0.8, reveal: 0.2 }, frames: [0x3d4448], top: 'cap', setbacks: 0, extras: {} } },
  mast: { style: { ...SHOPS, ...dark, walls: [metal(0x2c3f42)], frames: [0x24363a] } },
  north: { style: { like: 'lattice', walls: [['concrete', [0xa9a398]]], frames: [0x2b2f31] } },
  beige: { style: { like: 'court', walls: [['brick', [0xbfa98a]]], setbacks: 0, extras: { tank: 1 } }, use: 'office', year: 1925 },
  long: { style: { ...SHOPS, like: 'ribbon', walls: [['panel', [0x8b8d8d]]], setbacks: 0 }, use: 'shop', year: 1970 },
  black: { style: { ...dark, ...SHOPS } },
  dusk: { style: { ...dark, ...SHOPS } },
  bowed: { style: { like: 'lattice', walls: [['stone', [0x9c8274, 0x8f776b]]], frames: [0x33302e] } },
  slim: { style: { ...dark, ...SHOPS }, year: 2008 },
  dark: { style: dark },
  corner47: { style: light, year: 2022 },
  curved: { style: { ...light, ...SHOPS } },
  gifts: { style: brown, use: 'shop', year: 1910 },
  old1: { style: brown, use: 'shop', year: 1905 },
  old2: { style: brown, use: 'shop', year: 1902 },
  old3: { style: brown, use: 'shop', year: 1905 },
  old4: { style: brown, use: 'shop', year: 1899 },
}; // prettier-ignore

const middleOf = outline => [0, 1].map(axis => outline.reduce((sum, point) => sum + point[axis], 0) / outline.length);

function houseOf([name, height, built, looks, line, masses = []], index) {
  const footprint = readMapLine(line),
    [x, z] = middleOf(footprint),
    { style, use = height > 34 ? 'office' : index % 3 ? 'home' : 'shop', year } = NAMED[name] ?? {},
    sides = [...looks].map(look => SIDES[look]),
    age = TODAY - (year ?? (built || (height > 80 ? 1978 : 1900 + ((index * 37) % 55)))),
    top = masses.length ? Math.max(...masses.map(([up]) => up)) : height;
  return {
    ...{ footprint, x, z, y: KERB, height: top, sides, age, use, seed: index * 7919 + 11 },
    ...(style && { style }),
    views: sides.map(side => VIEWS[side]),
    ...(masses.length && {
      tiers: [
        { top: height, bare: true },
        ...masses.map(([up, outline], i) => ({ top: up, outline: readMapLine(outline), bare: i < masses.length - 1 })),
      ],
    }),
  };
}

/** The houses of the square and of the blocks beside it, as `createCityQuarterView` draws them. */
export const houses = HOUSES.map((row, index) => {
  const house = houseOf(row, index);
  return { ...house, look: houseLook(house) };
});

/** The same for those who walk and fly, and for the map: every mass by its outline, its foot and its height. */
export const homes = houses.flatMap(({ footprint, x, z, y, height, tiers = [{ top: height }] }) =>
  tiers.map(({ top, outline = footprint }) => ({ x, z, y, h: top, outline })),
);

const lines = STREETS.map(({ line }) => readMapLine(line)),
  nearLine = (line, x, z) =>
    line.slice(1).some(([bx, bz], i) => {
      const [ax, az] = line[i],
        t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < 14;
    }),
  nearHouse = ({ footprint }, x, z) => footprint.some(([px, pz]) => Math.hypot(px - x, pz - z) < 13) || insidePolygon(footprint, x, z);

/** The city round them, on the same grid of streets, with the towers of its skyline. */
export const beyond = planSkyline({
  ...{ seed: 12, x: -3, z: 4, turn: -0.506, block: [245, 60], streets: [27, 19.6], reach: 900, inner: 180, lots: [48, 90] },
  heights: [30, 105],
  tall: { share: 0.24, heights: [110, 215] },
  isFree: (x, z) => !lines.some(line => nearLine(line, x, z)) && !houses.some(house => nearHouse(house, x, z)),
  towers: FAR_TOWERS.map(([x, z, height, year]) => ({ x, z, height, wide: height > 280 ? 34 : 42, age: year ? TODAY - year : 6 })),
});
