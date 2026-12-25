/**
 * The parts of a round house under turf: a ring of boulders laid dry, walls of logs with a door of planks, and a thick roof of sod with a hole
 * at its crown for the smoke. Parts of a house as those of house-parts.js; the way in, to +z, breaks the stone and the timber. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { boulderRing, logRing, turfRoof } from 'roamwright/geometry/towns/turf-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { floor } = boulderRing(into, { wide: 7 });
 * const { eaves } = logRing(into, { at: floor.at, fits: floor, high: 2.8, wall: 0x7a6248 });
 * turfRoof(into, { at: eaves.at, fits: eaves, rise: 2.4, roof: 0x5a6b3c });
 * ```
 *
 * @level part
 * @need a round wall of logs, a ring of boulders or a roof of turf
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { C, stick, TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { colorOf, PLAIN_ROOF, PLAIN_WALL, SUNK, uprightJoint } from './house-parts.js';

const BOULDER = 1.45, // metres round the ring from one to the next
  CHAR = 0x372c25, // sRGB
  LOG = 0.39, // metres from log to log up the wall
  PANELS = 12, // straight lengths of wall round the ring
  // The turf from its eaves, which hang below its first course, to the crown, open round the smoke hole: how far out, and how high up.
  RIBS = [1, 1.015, 0.91, 0.68, 0.41, 0.19, 0.093],
  LEVELS = [-0.16, 0.04, 0.28, 0.59, 0.87, 0.99, 0.97];

// The way in of a round wall: how wide, and how far round from its middle it reaches.
function wayIn(doorway, radius) {
  const door = doorway ?? radius * 0.39,
    gap = Math.asin(Math.min(0.7, door / (2 * radius)));
  return { door, gap, span: TAU - 2 * gap };
}

/** A ring of boulders laid dry, the foot of a round house. What a fire left of one has gaps, and the stumps of its posts. */
export const boulderRing = definePart(
  'boulderRing',
  {
    wide: [6.4, 2, 60, 'm'],
    found: [0.65, -50, 200, 'm'],
    doorway: [null, 0.4, 10, 'm'], // the gap for the way in; null, by its width
    burned: [false],
    stone: [0x8d867a],
  },
  (into, own) => {
    const { R: random } = into.houseOf(own.seed),
      { wide, found } = own,
      radius = wide / 2,
      { gap, span } = wayIn(own.doorway, radius),
      count = Math.ceil((radius * span) / BOULDER),
      phase = random() * TAU, // where the waves of the turf over it begin
      stone = colorOf(into, own.stone);
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) {
        if (own.burned) into.far.add('cyl16', { y: -SUNK - found, wide: wide + 1, high: SUNK + found + 0.7, color: stone });
        return;
      }
      for (let i = 0; i < count; i++) {
        const angle = gap + ((i + 0.5) * span) / count,
          x = radius * Math.sin(angle),
          z = radius * Math.cos(angle);
        if (own.burned && random() < 0.2) continue;
        const shade = dim(stone, 0.77 + random() * 0.34),
          size = [1.95 + random() * 0.45, 1.35 + found, 1.15 + random() * 0.38];
        into.rubble.add(into.shapes.rock, shade, TRS(x, 0.27 - found * 0.32, z, ...size, angle));
        if (own.burned && i % 4 === 0)
          into.wood.add(into.shapes.taper, C(CHAR), TRS(x, 0.18, z, 0.43, 0.6 + random() * 1.1, 0.46, angle, random() * 0.19));
      }
    });
    return { floor: uprightJoint(own, [0, 0, 0], { wide, deep: wide, found, phase }) };
  },
);

/** A round wall of logs, with a door of planks between two posts. */
export const logRing = definePart(
  'logRing',
  { wide: [null, 2, 60, 'm'], high: [2.8, 1, 20, 'm'], doorway: [null, 0.4, 10, 'm'], wall: [null] }, // null: the ring's below
  (into, own) => {
    const house = into.houseOf(own.seed),
      { R: random } = house,
      { fits, high } = own,
      wide = own.wide ?? fits?.wide ?? 6.4,
      radius = wide / 2,
      { door, gap, span } = wayIn(own.doorway, radius),
      wall = colorOf(into, own.wall, house.col, PLAIN_WALL),
      z = Math.sqrt(radius * radius - door * door * 0.25);
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) {
        const under = SUNK + (fits?.found ?? 0);
        return into.far.add('cyl16', { y: -under, wide, high: high + under, color: wall });
      }
      const { wood, shapes } = into,
        on = (angle, y) => [radius * Math.sin(angle), y, radius * Math.cos(angle)],
        rows = Math.ceil((high - 0.42) / LOG);
      for (let i = 0; i < PANELS; i++) {
        const from = gap + (i * span) / PANELS,
          to = from + span / PANELS;
        for (let row = 0; row < rows; row++) {
          const y = 0.43 + (row * (high - 0.42)) / rows;
          stick(wood, on(from - 0.024, y), on(to + 0.024, y), 0.5, dim(wall, 0.79 + random() * 0.34), shapes.cyl);
        }
      }
      wood.box(0, -0.18, z - 0.17, door, high, 0.17, dim(wall, 0.28));
      for (let i = 0; i < 5; i++)
        wood.box(((i - 2) * door) / 5, -0.15, z - 0.04, door / 5 - 0.025, high - 0.2, 0.14, dim(wall, 0.7 + random() * 0.19));
      for (const side of [-1, 1]) wood.add(shapes.cyl, dim(wall, 0.86), TRS((side * door) / 2, -0.28, z, 0.38, high + 0.42, 0.38));
      stick(wood, [-door * 0.65, high - 0.1, z], [door * 0.65, high - 0.08, z + 0.04], 0.46, wall);
    });
    return {
      eaves: uprightJoint(own, [0, high, 0], { wide, deep: wide, round: true, wall, phase: fits?.phase }),
      front: uprightJoint(own, [0, 0, z], { wide: door, deep: high }),
    };
  },
);

/** A thick round roof of sod, sagging in waves, open at its crown. */
export const turfRoof = definePart(
  'turfRoof',
  { wide: [null, 2, 60, 'm'], rise: [2.6, 0.3, 30, 'm'], over: [0.63, 0, 5, 'm'], roof: [null] },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { fits, rise } = own,
      reach = (own.wide ?? fits?.wide ?? 6.4) / 2 + own.over,
      phase = fits?.phase ?? house.R() * TAU,
      roof = colorOf(into, own.roof, house.rc, PLAIN_ROOF);
    // the place and the color of the turf, `u` of the way round and `v` of the way up
    const place = (u, v) => {
      const angle = u * TAU,
        ring = Math.round(v * (LEVELS.length - 1)),
        wave = Math.sin(3 * angle + phase) * 0.027 + Math.sin(7 * angle - phase) * 0.017 + Math.cos(11 * angle) * 0.008,
        out = reach * RIBS[ring] * (1 + wave);
      return [Math.sin(angle) * out + v * 0.28, rise * LEVELS[ring] + wave * out * 0.66, Math.cos(angle) * out - v * 0.17];
    };
    const shade = (u, v) =>
      dim(roof, v < 0.16 ? 0.52 : 0.94 + 0.16 * Math.sin(u * TAU * 5 + phase + v * 5) + 0.1 * Math.cos(u * TAU * 9 - v * 8));
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far)
        return into.far.add('cone', { y: rise * LEVELS[0], wide: reach * 2, high: rise * (1 - LEVELS[0]), color: roof });
      sampleSurface(into.roof, 28, LEVELS.length - 1, place, shade, { blend: true, flip: true });
    });
    return { crown: uprightJoint(own, [0, rise * LEVELS.at(-1), 0], { wide: reach * 0.19, deep: reach * 0.19 }) };
  },
);
