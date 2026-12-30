/**
 * What stands along the streets of the estates: brown posts with two white globes in Bilkent 1, black ones with a single globe and tall lamps over the road in Bilkent Park, bins, and the
 * clipped hedges behind the pavements.
 * @module
 */
import { gateOnWay, hedgeRows, staggeredFittings } from 'roamwright/geometry/towns/way-rows.js';
import { PATHS } from './paths.js';
import { BROAD, STREETS, onLots } from './streets.js';
import { BIN_SCALE } from '../bins.js';

const BIRD_LAMP = { every: 23, back: BROAD - 0.35, what: { kind: 'globe', globes: 2, up: 3.7, round: 0.21, colour: 0x4b3528 } },
  PARK_LAMP = { every: 21, back: BROAD - 0.4, what: { kind: 'globe', globes: 1, up: 3.5, round: 0.22, colour: 0x23262a } },
  TALL = { every: 34, back: 0.45, from: 9, what: { kind: 'lamp' } },
  BIN = { every: 96, back: BROAD - 0.3, from: 5, what: { kind: 'postBin', scale: BIN_SCALE } },
  ROWS = { birds: [BIRD_LAMP, BIN], park: [PARK_LAMP, BIN], boulevard: [PARK_LAMP, TALL, BIN] },
  WALK_LAMP = { every: 19, back: 0.3, what: { kind: 'globe', globes: 2, up: 3, round: 0.2, colour: 0x2b3130 } },
  WALK_SEAT = { every: 52, back: 0.55, from: 11, what: { kind: 'bench' }, beside: { kind: 'bin', scale: BIN_SCALE } };

const WAYS = [...STREETS, ...PATHS],
  HEDGE = { every: 2.15, size: [0.95, 1.25], seed: 97 },
  WALK_HEDGE = { ...HEDGE, back: 1.05, first: 50, bare: 0.1, planted: walk => walk.hedged };

// Where something may stand beside a way: on no other of the estates' own, on no bay, and where all else round them leaves room.
const sitesIn = (isFree, others) => ({ clear: BROAD, others, isOpen: (x, z) => !onLots(x, z, 0.6) && isFree(x, z) });

// The broader roads in Bilkent Park have high lamps as well as the globes.
function alongStreet(street, phase, sites) {
  const row = street.lay === 'park' && street.width > 5.8 ? 'boulevard' : street.lay;
  return staggeredFittings(street, ROWS[row], { ...sites, phase });
}

/**
 * The gates: the street's number, `at` metres along it from its first point or, below nought, from its last; the `hut` beside it on the left (-1) or the right (1), with `booms` across the way
 * and the `wall` with the estate's name.
 */
const GATES = [
  { way: 28229252, at: 16, hut: 1, booms: true },
  { way: 213088806, at: -14, hut: -1, booms: true },
  { way: 308891198, at: -12, hut: 1, booms: true },
  { way: 975620592, at: 24, hut: 1, wall: { side: -1, text: 'ÇAMLIK SİTESİ', badge: 'fir', long: 6.4 } },
  { way: 225524293, at: -5, hut: -1 },
];

// The board at the fork inside Bilkent Park, three planks of grey mauve in a frame of steel; its small lines cannot be read on any picture and are left out.
const BOARD = {
    ...{
      kind: 'wayBoard',
      x: 787,
      z: -1322.5,
      yaw: -1.1,
      wide: 1.8,
      each: 0.24,
      foot: 0.8,
      colour: 0x8f8496,
      ink: 0xf0edf2,
      postColour: 0x77797c,
    },
    rows: [
      { text: 'BLOK VE DÜKKANLAR', arrow: 'left' },
      { text: 'KREŞ-SOS.TESİS', arrow: 'right' },
      { text: 'YÖNETİM OFİSİ', arrow: 'right' },
    ],
  },
  // Eldem Sokak: orange posts and benches before the deck, tubs before the shops
  ELDEM = { from: [63, -1353.5], to: [84, -1333], back: 1 };

function onEldem() {
  const [[ax, az], [bx, bz]] = [ELDEM.from, ELDEM.to],
    long = Math.hypot(bx - ax, bz - az),
    [ux, uz] = [(bx - ax) / long, (bz - az) / long],
    yaw = Math.atan2(uz, -ux), // it looks over the street to the shops
    at = (along, out) => ({ x: ax + ux * along - uz * out, z: az + uz * along + ux * out, yaw });
  return [
    ...Array.from({ length: 5 }, (_, i) => ({ kind: 'softPost', up: 0.75, colour: 0xd8562c, ...at(2 + i * 6.2, 0) })),
    ...[5, 11, 20, 26].map(along => ({ kind: 'bench', ...at(along, ELDEM.back) })),
    ...[8, 23].map(along => ({ kind: 'postBin', scale: BIN_SCALE, ...at(along, ELDEM.back) })),
    // white tubs with a clipped bush each, by the doors of the shops
    ...['59.6,-1384.8', '62.5,-1382', '71.1,-1373.6', '78.2,-1366.7', '81,-1363.9'].map(place => {
      const [x, z] = place.split(',').map(Number);
      return { kind: 'planter', x, z, yaw, wide: 0.72, deep: 0.72, high: 0.45, balls: 1, colour: 0xe4e1d8 };
    }),
  ];
}

/**
 * @param {(x: number, z: number) => boolean} isFree Whether a place is clear of all houses, and of the roads the estates open on.
 * @returns {object[]} Lamps, bins, benches, boards and gates as `planMappedQuarter` takes its `things`.
 */
export const estateThings = isFree => [
  BOARD,
  ...onEldem(),
  ...STREETS.flatMap((street, phase) => alongStreet(street, phase, sitesIn(isFree, STREETS))),
  ...PATHS.flatMap((walk, phase) =>
    staggeredFittings(walk, walk.hedged ? [WALK_LAMP, WALK_SEAT] : [WALK_LAMP], { ...sitesIn(isFree, WAYS), phase }),
  ),
  ...GATES.flatMap(({ way, ...gate }) =>
    gateOnWay(
      STREETS.find(street => street.way === way),
      { ...gate, walk: BROAD },
    ),
  ),
];

/**
 * @param {(x: number, z: number) => boolean} isFree As {@link estateThings} takes it.
 * @returns {{ x: number, z: number, size: number, turn: number, shade: number }[]} Lengths of clipped hedge, each about 2.2 metres.
 */
export const estateHedges = isFree => [
  ...hedgeRows(STREETS, { ...HEDGE, ...sitesIn(isFree, STREETS), back: BROAD + 0.75 }),
  ...hedgeRows(PATHS, { ...WALK_HEDGE, ...sitesIn(isFree, WAYS) }),
];
