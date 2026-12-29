/**
 * What stands along the streets of the estates: brown posts with two white globes in Bilkent 1, black ones with a single globe and tall lamps over the road in Bilkent Park, bins, and the
 * clipped hedges behind the pavements.
 * @module
 */
import { createHash } from 'roamwright/math/numbers/random.js';
import { PATHS } from './paths.js';
import { BROAD, STREETS, awayFromLine, isBuilt, onLots } from './streets.js';

const LAMPS = {
    birds: { every: 23, by: 0.35, what: { kind: 'globe', globes: 2, up: 3.7, round: 0.21, colour: 0x4b3528 } },
    park: { every: 21, by: 0.4, what: { kind: 'globe', globes: 1, up: 3.5, round: 0.22, colour: 0x23262a } },
  },
  TALL = { every: 34, kind: 'lamp' }, // over the broader streets of Bilkent Park
  BINS = { every: 96, kind: 'postBin' },
  HEDGE = { every: 2.15, by: 0.75, size: [0.95, 1.25] },
  chance = createHash(97);

// Goes along both sides of a street `out` metres past its road, a step every so many metres; not where another street comes in, nor over a row of bays or a house.
function* besideStreet(street, out, every, from = every / 2, others = STREETS) {
  const { line, width } = street;
  let left = from;
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    for (; left < long; left += every)
      for (const side of [1, -1]) {
        const off = side * (width / 2 + out),
          [x, z] = [ax + ux * left - uz * off, az + uz * left + ux * off];
        if (others.some(other => other !== street && awayFromLine(other.line, x, z) < other.width / 2 + BROAD)) continue;
        if (onLots(x, z, 0.6) || isBuilt(x, z)) continue;
        yield { x, z, side, yaw: Math.atan2(-uz, ux), at: left + i * 1000 };
      }
    left -= long;
  }
}

const toRoad = ({ yaw, side }) => yaw + (side > 0 ? Math.PI : 0),
  toThings = (places, what) => places.map(place => ({ ...what, x: place.x, z: place.z, yaw: toRoad(place) }));

// By turns on one side of a street and on the other.
const inTurns = (street, number, { every, out, from, others }) =>
  [...besideStreet(street, out, every / 2, from, others)].filter((_, i) => (i + number) % 4 === 0 || (i + number) % 4 === 3);

function alongStreet(street, number) {
  const { every, by, what } = LAMPS[street.lay],
    isMain = street.lay === 'park' && street.width > 5.8;
  return [
    ...toThings(inTurns(street, number, { every, out: BROAD - by }), what),
    ...toThings(isMain ? inTurns(street, number, { every: TALL.every, out: 0.45, from: 9 }) : [], { kind: TALL.kind }),
    ...toThings(inTurns(street, number, { every: BINS.every, out: BROAD - 0.3, from: 5 }), { kind: BINS.kind }),
  ];
}

const WAYS = [...STREETS, ...PATHS];

// Lamps with two globes, and by the walk through the wood benches with a bin beside them.
function alongWalk(walk, number) {
  const at = (every, out, from) => inTurns(walk, number, { every, out, from, others: WAYS }),
    seats = walk.hedged ? at(52, 0.55, 11) : [];
  return [
    ...toThings(at(19, 0.3), { kind: 'globe', globes: 2, up: 3, round: 0.2, colour: 0x2b3130 }),
    ...toThings(seats, { kind: 'bench' }),
    ...seats
      .filter((_, i) => i % 2 === 0)
      .map(({ x, z, yaw, side }) => ({ kind: 'bin', x: x + 1.7 * Math.cos(yaw), z: z - 1.7 * Math.sin(yaw), yaw: toRoad({ yaw, side }) })),
  ];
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

function atGate({ way, at, hut, booms, wall }) {
  const { line, width } = STREETS.find(row => row.way === way),
    ordered = at < 0 ? [...line].reverse() : line;
  let left = Math.abs(at),
    i = 1;
  const longOf = k => Math.hypot(ordered[k][0] - ordered[k - 1][0], ordered[k][1] - ordered[k - 1][1]);
  while (i < ordered.length - 1 && left > longOf(i)) left -= longOf(i++);
  const [[ax, az], [bx, bz]] = [ordered[i - 1], ordered[i]],
    [ux, uz] = [(bx - ax) / longOf(i), (bz - az) / longOf(i)],
    beside = (side, out, on = 0) => ({ x: ax + ux * (left + on) - uz * side * out, z: az + uz * (left + on) + ux * side * out }),
    inward = side => Math.atan2(-uz, ux) + (side > 0 ? Math.PI : 0);
  return [
    { kind: 'porterHut', ...beside(hut, width / 2 + BROAD + 0.7, 2.6), yaw: inward(hut) },
    ...(booms ? [-1, 1] : []).map(side => ({
      kind: 'boom',
      long: width / 2 - 0.35,
      open: side === hut ? 0 : 1.2,
      ...beside(side, width / 2 + 0.3),
      yaw: Math.atan2(side * ux, side * uz),
    })),
    ...(wall ? [{ kind: 'nameWall', ...wall, ...beside(wall.side, width / 2 + BROAD + 0.9), yaw: inward(wall.side) }] : []),
  ];
}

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
    ...[8, 23].map(along => ({ kind: 'postBin', ...at(along, ELDEM.back) })),
    // white tubs with a clipped bush each, by the doors of the shops
    ...['59.6,-1384.8', '62.5,-1382', '71.1,-1373.6', '78.2,-1366.7', '81,-1363.9'].map(place => {
      const [x, z] = place.split(',').map(Number);
      return { kind: 'planter', x, z, yaw, wide: 0.72, deep: 0.72, high: 0.45, balls: 1, colour: 0xe4e1d8 };
    }),
  ];
}

/** @returns {object[]} Lamps, bins, benches, boards and gates as `planMappedQuarter` takes its `things`. */
export const estateThings = () => [
  BOARD,
  ...onEldem(),
  ...STREETS.flatMap(alongStreet),
  ...PATHS.flatMap(alongWalk),
  ...GATES.flatMap(atGate),
];

/** @returns {{ x: number, z: number, size: number, turn: number, shade: number }[]} Lengths of clipped hedge, each about 2.2 metres. */
export function estateHedges() {
  const [low, high] = HEDGE.size,
    // whole stretches have none, and each has its gates
    grown = (places, number, bare) =>
      places.flatMap(({ x, z, side, yaw, at }) =>
        chance(Math.floor(at / 38), number, side) < bare || chance(Math.floor(at / 13), number, side + 5) < 0.12
          ? []
          : [{ x, z, turn: yaw, size: low + (high - low) * chance(Math.floor(at / 38), number, side + 9), shade: chance(x, z, 3) }],
      );
  return [
    ...STREETS.flatMap((street, number) => grown([...besideStreet(street, BROAD + HEDGE.by, HEDGE.every)], number, 0.3)),
    ...PATHS.flatMap((walk, number) =>
      walk.hedged ? grown([...besideStreet(walk, 1.05, HEDGE.every, undefined, WAYS)], number + 50, 0.1) : [],
    ),
  ];
}
