/**
 * What stands along the streets of the estates: brown posts with two white globes in Bilkent 1, black ones with a single globe and tall lamps over the road in Bilkent Park, bins, and the
 * clipped hedges behind the pavements.
 * @module
 */
import { createHash } from 'roamwright/math/numbers/random.js';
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
function* besideStreet(street, out, every, from = every / 2) {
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
        if (STREETS.some(other => other !== street && awayFromLine(other.line, x, z) < other.width / 2 + BROAD)) continue;
        if (onLots(x, z, 0.6) || isBuilt(x, z)) continue;
        yield { x, z, side, yaw: Math.atan2(-uz, ux), at: left + i * 1000 };
      }
    left -= long;
  }
}

/** @returns {object[]} Lamps and bins as `planMappedQuarter` takes its `things`. */
export const estateThings = () =>
  STREETS.flatMap((street, number) => {
    const { every, by, what } = LAMPS[street.lay],
      isMain = street.lay === 'park' && street.width > 5.8,
      toRoad = ({ yaw, side }) => yaw + (side > 0 ? Math.PI : 0);
    // by turns on one side and on the other
    const inTurns = (step, out, from) =>
      [...besideStreet(street, out, step, from)].filter((_, i) => (i + number) % 4 === 0 || (i + number) % 4 === 3);
    return [
      ...inTurns(every / 2, BROAD - by).map(place => ({ ...what, x: place.x, z: place.z, yaw: toRoad(place) })),
      ...(isMain ? inTurns(TALL.every / 2, 0.45, 9) : []).map(place => ({ kind: TALL.kind, x: place.x, z: place.z, yaw: toRoad(place) })),
      ...inTurns(BINS.every / 2, BROAD - 0.3, 5).map(place => ({ kind: BINS.kind, x: place.x, z: place.z, yaw: toRoad(place) })),
    ];
  });

/** @returns {{ x: number, z: number, size: number, turn: number, shade: number }[]} Lengths of clipped hedge, each about 2.2 metres. */
export const estateHedges = () =>
  STREETS.flatMap((street, number) =>
    [...besideStreet(street, BROAD + HEDGE.by, HEDGE.every)].flatMap(({ x, z, side, yaw, at }) => {
      // whole stretches have none, and each has its gates
      if (chance(Math.floor(at / 38), number, side) < 0.3 || chance(Math.floor(at / 13), number, side + 5) < 0.12) return [];
      const [low, high] = HEDGE.size;
      return [{ x, z, turn: yaw, size: low + (high - low) * chance(Math.floor(at / 38), number, side + 9), shade: chance(x, z, 3) }];
    }),
  );
