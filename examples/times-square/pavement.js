/**
 * What stands on the pavements of the square beside its carts and tables, and who is at work there: benches of black stone, newsstands, boxes of papers, pillars to call from, fences
 * by the ticket booth, a stair down to the trains, a shed under a house being mended, police. Places by the open map where it has them, else estimates.
 * @module
 */
import { stairHole, stairSolid } from 'roamwright/geometry/towns/avenue-things.js';
import { strewBeside } from 'roamwright/geometry/towns/beside-line.js';
import { wornStreets } from 'roamwright/geometry/towns/worn-streets.js';
import { rowAlong, seatsOf } from 'roamwright/motion/towns/place-spots.js';

const KERB = 0.15, // metres the pavements lie over the roadways
  EAST = 1.12, // the way one looks over the avenue from its west side, radians; WEST from its east
  WEST = -2.02,
  REFUSE = [0.55, 0.8], // metres in from the kerb the bags lie that the night's round takes
  SACKS = [0x141517, 0x1c1d20, 0x141517, 0x4a4c50], // what the night's round takes is black, now and then grey
  RESTING = { phone: 3, chat: 3, eat: 1, drink: 2, listen: 1 },
  NAMES = { news: 'NEWS  CANDY  SNACKS', stair: '42 ST  SUBWAY' };

const at = (kind, rows, more) => rows.map(([x, z, yaw = EAST, own]) => ({ kind, x, z, yaw, ...more, ...own }));

const BENCHES = at('wedgeBench', [[0, -27.8], [13, -56.6, EAST, { long: 11 }], [7.6, -61.2, EAST, { long: 9 }], [-20.6, 62, EAST, { long: 12 }], [-48, 107, EAST, { long: 13 }], [-32.6, 101, EAST, { long: 9 }], [53.4, -117.2, EAST, { long: 8 }], [45, -110.6, EAST, { long: 9 }], [37.4, -114.6, EAST, { long: 8 }]], { paint: 0x57514f }), // prettier-ignore
  STAIR = { kind: 'subwayStair', x: -62.4, z: 93, y: KERB, yaw: EAST, name: NAMES.stair },
  BOXES = [[28.6, -81.4, -0.5], [15.2, -71, 2.6], [-55.4, 79.6, WEST], [-66.8, 142.6, -0.5], [49.6, -69.6, WEST], [41.4, -56, WEST], [11, 1, WEST], [-12.4, -10.6, 2.6]], // prettier-ignore
  PILLARS = [[34.6, -83.8], [21.6, -66], [-5.4, -12.4], [-3.4, 19.6], [-29.6, 65.4], [-41.6, 88.2], [-79, 122, WEST], [58, -84, WEST]]; // prettier-ignore

/** The things, as rows for `placeThings`. */
export const goods = [
  ...BENCHES,
  STAIR,
  ...at('newsstand', [[11, -104.6, 1.31], [-57.4, 85.4, WEST], [-37.2, 137, -1.85]], { name: NAMES.news }), // prettier-ignore
  ...at('paperBoxes', BOXES),
  ...at('callPillar', PILLARS),
  ...at('crowdFence', [[31.6, -131.4, 1.25, { count: 8 }], [37.8, -129.4, 1.25, { count: 7 }], [27.4, -79.6, -0.5], [-1.4, -76.2, -0.5]], { count: 2 }), // prettier-ignore
  ...at('pavementShed', [[57.4, -83.4, WEST], [-2.7, 44.3, -1.909, { size: [22, 3.4] }], [-118.6, 130.1, 2.64, { size: [24, 3.6] }], [87.2, -27.5, 2.65, { size: [20, 3.4], paint: 0x31445c }]], { size: [17, 3.8] }), // prettier-ignore
  ...at('steamStack', [
    [1.7, -22.6],
    [-34, 61.8, EAST, { high: 2.6 }],
  ]),
];
const stair = { ...STAIR, ax: Math.cos(STAIR.yaw), az: -Math.sin(STAIR.yaw) };
/** Where the ground is open under a stair: for `createLaidLand`. */
export const holes = [stairHole(stair)];
/** Where no iron lies for its sake: 1.6 m more to every side than it is long and wide. */
export const stairRoom = stairHole({ ...stair, long: 9.2, wide: 4.9 }).points;
/** What keeps visitors out of it, one of the `stands` of `standCitySquare`. */
export const stairs = { solids: [stairSolid(stair)] };

/**
 * The wear of the streets: silt along the kerbs, iron in the pavements and the road.
 * @param {object} given What `wornStreets` asks of the place: `pavements`, `roads`, `isPavement`, `isRoad`.
 */
export const wearOf = given => wornStreets({ ...given, every: { roadPlate: 70 }, seed: 11 });

// Two of the police stand together at a corner; sellers of tickets in red go up to whoever passes.
const pair = ([x, z, yaw]) => [
  { x, z, yaw, role: 'wait' },
  { x: x + 0.95 * Math.cos(yaw), z: z - 0.95 * Math.sin(yaw) + 0.2, yaw: yaw - 0.5, role: 'talk' },
];
/** Who stands and sits here, for `createOpenWalkers`' `seats`. */
export const atWork = [
  ...[[36, -91, -1], [16.6, -67, 0.2], [-4, -14.6, -0.6], [-24, 71, 0.5], [-50, 82, -1.4], [-59.4, 138, 0.2]].flatMap(pair).map((one, i) => ({ ...one, home: 1, look: i % 3 ? 'police officer' : 'officer in the cold' })), // prettier-ignore
  ...[[29.4, -98, -0.6], [34, -84.6, 0.4], [8.4, -48, 0.8], [-13, 40, 2.6], [-44.6, 96, 1.4], [26, -112, 0.9]].map(([x, z, yaw]) => ({ x, z, yaw, role: 'talk', look: 'ticket seller' })), // prettier-ignore
  // on the lower half of the benches, their backs to its other side
  ...BENCHES.flatMap(({ x, z, yaw, long = 10 }, i) => {
    const at = (along, out) => [x + Math.cos(yaw) * along + Math.sin(yaw) * out, z - Math.sin(yaw) * along + Math.cos(yaw) * out],
      line = [at(-long * 0.46, 0.5), at(-long * 0.06, 0.5)],
      perch = [0.44, 0.65];
    return seatsOf(rowAlong({ line, perch, y: perch.map(high => KERB + high), back: 0.28, rest: 'ground', at: RESTING, between: 1, seed: i }), { taken: 0.75, seed: i }); // prettier-ignore
  }),
];

/**
 * Bags of refuse put out by the kerb, in heaps before one house in a few.
 * @param {number[][][]} kerbs Outlines of the pavements, metres. @param {(x: number, z: number) => boolean} isFree Whether one may lie at a place.
 */
export const refuseAt = (kerbs, isFree) =>
  kerbs
    .flatMap((kerb, seed) =>
      strewBeside([...kerb, kerb[0]], {
        kind: 'bags',
        every: 11,
        back: REFUSE,
        taken: 0.3,
        turns: 0.15,
        seed,
        more: own => ({ count: 2 + Math.floor(own(1) * 5), size: 1.2 + 0.5 * own(2), colours: SACKS }),
      }),
    ) // prettier-ignore
    .filter(({ x, z }) => isFree(x, z));

/** What nobody walks through. */
export const standing = [
  ...goods.filter(({ kind }) => kind === 'newsstand').map(({ x, z }) => ({ x, z, r: 2 })),
  ...[...BENCHES, { ...STAIR, long: 7.5 }].flatMap(({ x, z, yaw, long = 10 }) =>
    [-0.36, -0.12, 0.12, 0.36].map(share => ({ x: x + Math.cos(yaw) * long * share, z: z - Math.sin(yaw) * long * share, r: 1.5 })),
  ),
];
