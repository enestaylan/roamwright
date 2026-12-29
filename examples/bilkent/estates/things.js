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

/** @returns {object[]} Lamps, bins and benches as `planMappedQuarter` takes its `things`. */
export const estateThings = () => [...STREETS.flatMap(alongStreet), ...PATHS.flatMap(alongWalk)];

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
