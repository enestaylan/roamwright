/**
 * The Odeon in figures, metres. Its own frame has the middle of its round for origin and the floor before its first row for 0: x to the east, to the stage and the front, z to the south.
 * Measured on the map, from the air and by angle in the photographs; heights hold to some two metres.
 * @module
 */
import { roundTheatre } from 'roamwright/geometry/premises/round-theatre.js';
import { insidePolygon, polygonArea } from 'roamwright/math/plane/polygon.js';

/** Where that origin lies in the campus: `y` over the main square. */
export const AT = Object.freeze({ x: 265.5, y: -56, z: -712.6 });

/** The travertine that nearly all of it is of: a stuff as the faces take it, its colour sRGB. A pale cream: the paint itself, read against a white that stood in the same light. */
export const STONE = Object.freeze({ surface: 'travertine', colour: 0xe8d9c0, wear: 0.3 });

/** The same stone on the walls that look into the round, where no rain bleaches it: tan as it came from the quarry; what the walls' colour is multiplied by, linear. */
export const TAN = Object.freeze([0.68, 0.62, 0.58]);

/** The columns' drums, a little warmer than the walls. */
export const COLUMN = Object.freeze({ ...STONE, colour: 0xe8d6b9 });

/** All of it is of one quarry: hardly a slab warmer than the next, with soft veins that wander over many. */
export const VEINED = Object.freeze({ hues: 0.15, veins: 0.45 });

/** What of it is trodden more, or bleached: its floors, the steps out of doors, the round before the stage, the rows. */
export const TRODDEN = Object.freeze({
  deck: Object.freeze({ ...STONE, wear: 0.5 }),
  steps: Object.freeze({ ...STONE, colour: 0xd3c7b1, wear: 0.55 }),
  yard: Object.freeze({ ...STONE, colour: 0xcac0ae, wear: 0.45, seed: 3 }), // the large slabs before the end stairs, bleached and trodden
  round: Object.freeze({ ...STONE, colour: 0xb9ae9b, wear: 0.7 }), // (the round and its rows were matched under the cloth, whose light is another)
  booth: Object.freeze({ ...STONE, colour: 0xcbbfa9, wear: 0.4 }),
});

/** Smooth white plaster on what one sees from below: the porches, the drum, the ceiling of the loggias. */
export const PLASTER = Object.freeze({ surface: 'render', colour: 0xe8eaee, wear: 0.12, seed: 8 });

/** Its metal, sRGB: the arch and its ribs, the drum over the door, the bars of the glass, the hand rails, the gates of slats. */
export const METAL = Object.freeze({ steel: 0xb9c0c4, drum: 0xbfcbd8, bars: 0xe2e4e2, rails: 0xa9adaf, gates: 0x78828d });

/** What the cream cloth overhead lets through and its open sides let in, of the light out of doors: linear. */
export const UNDER_CLOTH = Object.freeze([1.37, 1.33, 1.25]);

/** The same for the strips and swags that hang close below that cloth, one before the other: less of it, and warmer, for it has been through more than one. */
export const AMONG_CLOTHS = Object.freeze([1.12, 1.02, 0.86]);

/** The same white enamel on the perforated sheet and its rolled tubes. */
export const CHAIR = Object.freeze({ wide: 0.55, colour: 0xe1dfd9 });

/** How high one stands: on the stage, on the upper and the lower forecourt, in the foyer and the loggias; `under`, how deep its walls go. */
export const LEVELS = Object.freeze({ stage: 1, plaza: -3.8, court: -5, foyer: -2.3, loggia: 0, under: -5.4 });

/** The front's houses; what is told for the south stands mirrored in the north. */
export const HOUSE = Object.freeze({
  stage: { radius: 11, apron: -8.6, plane: 4.5 }, // the apron before that x is of wood
  recess: { back: 12, wide: 5.9, narrow: 5, high: 7.1 },
  tower: { x0: 4.5, x1: 21.2, z0: 4.9, z1: 14.5, top: 13.6, beside: 6.7, aside: 12.6 }, // by the stage it stands farther from the axis, and ends nearer to it
  side: { x: 3.75, z0: 16.3, z1: 23.9, top: 4.9 }, // the wall beside the rows, up to their cross aisle
  screen: { x: 9, z0: 14.5, z1: 44, top: 13.6 }, // and the one behind it, which looks to the wood
  // beside the tower, to `bay`, it stands open down to the forecourt; from there on it is a deck
  // and past `open` a deck on columns
  loggia: { x0: 9.3, x1: 17.2, open: 38.5, z1: 43.5, low: 10.3, top: 12.6, bay: 27 },
  glass: { x: 13, top: 3.9 },
  stair: { steps: 22, tread: 0.37, top: { x: 25.2, z: 44.6 } }, // the corner from which both wings of the stair fold out
});

/** What the map, the search and the labels tell of it besides its name. */
export const PLACE = {
  // the middle of the round, near enough to its hall that whoever comes by its address stands before its doors
  x: AT.x,
  z: AT.z,
  desc: 'The open-air theatre of the university: some four thousand seats in the round under a stretched roof, for concerts and for the graduations.',
};

/** The hall behind the glass, under the floor of the stage (`buildings/odeon.js`): how far west it goes, the line of its walls beside the axis, how far its two ways out go under the towers and between which x they lie, how high it is, and its glass. */
export const FOYER = Object.freeze({ back: 5, wall: 4.9, reach: HOUSE.tower.aside, ways: Object.freeze([6.6, 9]), high: 3.25, glass: 3.1 });

/** Those ways come out on a floor dug down beside the towers, from which steps climb west to the floor of the round: how far it goes from the axis, where the steps begin and how deep each is. */
export const SUNK = Object.freeze({ z1: 14.45, foot: 7.4, steps: 14, tread: 0.3 });

const [ROOM, WELL, STAGE_DOOR] = [[4.72, 6.95, 17.3, 12.35], [9, 6.95, 16.1, 9.15], [7.25, 8.35]]; // prettier-ignore
/**
 * The rooms behind the stage, one in each tower, on the stage's level, with a stair down to the foyer's way out: a guess (`buildings/odeon-backstage.js`). `room` and `well`, the outlines `[x0, z0, x1, z1]` of both
 * floors, for the south; `door`, from the stage, and `foyer`, from below: how far along the wall and how wide. `hollows`, what the towers leave open for them, `[x0, x1, z0, z1, y0, y1]`.
 */
export const BACKSTAGE = Object.freeze({
  ...{ room: ROOM, well: WELL, high: 3.1 },
  door: { at: (STAGE_DOOR[0] + STAGE_DOOR[1]) / 2, wide: 0.95, high: 2.1 },
  foyer: { at: 8.05, wide: 0.9, high: 2.05 },
  hollows: [
    [ROOM[0], ROOM[2], ROOM[1], ROOM[3], LEVELS.stage - 0.4, LEVELS.stage + 3.7],
    [WELL[0], WELL[2], WELL[1], WELL[3], LEVELS.foyer - 0.5, LEVELS.stage],
    [HOUSE.tower.x0, ROOM[0], ...STAGE_DOOR, LEVELS.stage, LEVELS.stage + 2.2],
  ],
});

/** Its stairs, radians from the axis: three to each side, and one up its middle that the booth of the sound parts in two. */
export const STAIRS = [-1.36, -0.93, -0.36, { at: 0, rows: [0, 2] }, { at: 0, rows: [11, 28] }, 0.36, 0.93, 1.36];

/** The steps of wood up to the stage, one flight to each side: at which angle, how broad, how many risers and how deep each tread. */
export const STAGE_STEPS = Object.freeze({ angle: 1.12, wide: 1.4, risers: 5, tread: 0.27 });

/** The rows whose middle that booth takes up. */
export const BOOTH = Object.freeze([5, 10]);

/** The rows: three in front, eight over a wall, a cross aisle, eighteen above it and the gallery with its pairs of columns. */
export const THEATRE = Object.freeze({
  radius: 13,
  past: 3.5,
  banks: [
    { rows: 3, deep: 0.93, high: 0.4 },
    { rows: 8, deep: 0.93, high: 0.42, step: 0.48, walk: 2.2, parapet: 0.5 },
    { rows: 18, deep: 0.91, high: 0.48 },
  ],
  stairs: STAIRS,
  stairWide: 1.3,
  stone: { ...STONE, colour: 0xb9ad9b, wear: 0.6 },
  foot: { tint: [0.34, 0.3, 0.24], deep: 0.66 }, // brown under the chairs, where nobody sweeps
  rails: { rows: 7, high: 0.9, surface: 'paint', colour: 0xb4b7b6 },
  gallery: {
    deep: 4.2,
    high: 2.35,
    every: 2.9,
    pair: 0.72,
    pier: 0.52,
    thick: 0.95,
    foot: 19.5,
    colour: 0xc6c0b4,
    lintel: 0.85,
    inside: 0xa98f6a,
    outside: STONE.colour,
    doors: [-1, 1], // where the stairs behind the rows come up to it
  },
  open: [
    ...[-1, 1].flatMap(side => [
      span(side, 1.41, 1.95, [0, 3]), // the ways in to the floor
      span(side, 0.64, 0.715, [19, 25]), // stairs that come up out of the bank
    ]),
    { from: -0.195, to: 0.195, rows: BOOTH }, // where the sound is mixed
  ],
  seat: 0.569,
});
function span(side, near, far, rows) {
  const [from, to] = side > 0 ? [near, far] : [-far, -near];
  return { from, to, rows };
}

/** @returns {ReturnType<typeof roundTheatre>} The rows, made anew at each call. */
export const rows = () => roundTheatre(THEATRE);

const [LOW, MIDDLE, HIGH] = THEATRE.banks,
  AISLE = THEATRE.radius + LOW.rows * LOW.deep + MIDDLE.rows * MIDDLE.deep,
  /** The cross aisle's height. */
  AISLE_Y = LOW.rows * LOW.high + MIDDLE.rows * MIDDLE.high + MIDDLE.step;
/**
 * The height of the rows, taken as a slope.
 *
 * @param {number} radius Metres from the middle.
 * @returns {number} Metres over the floor.
 */
export function bankAt(radius) {
  if (radius < THEATRE.radius) return 0;
  if (radius < AISLE) return (AISLE_Y * (radius - THEATRE.radius)) / (AISLE - THEATRE.radius);
  const over = radius - AISLE - MIDDLE.walk;
  return AISLE_Y + Math.max(0, Math.min(HIGH.rows * HIGH.high, (over / HIGH.deep) * HIGH.high));
}

/** The great arch: how far east its feet and its crown stand, half its span, the height of its feet and what it rises over them, how deep and wide it is. */
export const ARCH = Object.freeze({ foot: 11.5, crown: 7, half: 59.5, middle: -1.5, y: -1.5, rise: 34, deep: 3.6, wide: 3.4 });
/**
 * @param {number} z Along its span.
 * @returns {number[]} `[x, y, z]`, the middle between its upper chords there.
 */
export function archAt(z) {
  const { half, middle, rise, y, foot, crown } = ARCH,
    radius = (half * half + rise * rise) / (2 * rise),
    up = Math.sqrt(radius * radius - (z - middle) ** 2) - (radius - rise);
  return [foot + ((crown - foot) * up) / rise, y + up, z];
}

/** The feet of the ribs on the rear wall, `[x, z]`, from the south round to the north, at which z each meets the arch, and how high the slope lies where its stay is held behind the wall. */
export const RIBS = [
  { foot: [-22.3, 44.3], meets: 36.1, ground: 7.3 },
  { foot: [-36.3, 29], meets: 24.6, ground: 7.1 },
  { foot: [-44.8, 10.7], meets: 11.2, ground: 9.6 },
  { foot: [-45.4, -10.9], meets: -3.6, ground: 8.4 },
  { foot: [-36, -29.3], meets: -17.6, ground: 8 },
  { foot: [-21.2, -43.6], meets: -32, ground: 5.3 },
];

/** The forecourt: what is paved with small setts in squares, and what with large slabs, `[x0, z0, x1, z1]`, and its steps down. */
export const COURT = Object.freeze({
  east: 63,
  north: -66,
  south: 58,
  setts: [
    ...[[28.7, -66, 47, -54], [34, -54, 47, -38], [28.7, -38, 47, -34.3], [28.7, -34.3, 44.6, -17.5], [28.7, -17.5, 41.5, 10], [28.7, 10, 44.6, 26.6], [28.7, 26.6, 47, 32]], // prettier-ignore
    ...[[9, -28, 28.7, 22], [9, -66, 28.7, -54], [37.2, 32, 47, 58]], // prettier-ignore
  ],
  slabs: [[9, -54, 28.7, -28], [28.7, -54, 34, -38], [9, 22, 28.7, 58]], // prettier-ignore
  southYard: [28.7, 32, 37.2, 58], // where the drain turns east from the foot of the folded stair
  poles: { from: [62.1, -50], to: [61.6, -36.5], count: 14, high: 9 }, // for flags, in a row
  fountain: { x: 51.4, z: -2.8, radius: 7.3 },
  planters: [[44.6, -34.3, 50.4, -17.5], [44.6, 10, 50.4, 26.6]], // prettier-ignore
  flowers: { box: [13.9, -55.6, 15.6, -51.6], high: 0.72, wall: 0.24, stuff: { ...STONE, colour: 0xcbb197, wear: 0.4 } }, // the box of tan stone with yellow flowers before the northern bank (13)
});

/** The stairs up behind the rows, between their last wall and the bank: from the landing at the head of the narrow stair to the gallery's doors, four flights round the wall. For the south; mirrored in the north. */
export const BEHIND = Object.freeze({
  radius: 46.015,
  wide: 1.9,
  from: LEVELS.loggia,
  flights: 4,
  landing: 1.4,
  last: 2.6,
  wall: 0.4,
  over: 2.3,
  parapet: 1.1,
});
const PAST = 0.9; // radians from which on the ground is held down for them

const round = Array.from({ length: 37 }, (_, i) => {
    const angle = -1.65 + (3.3 * i) / 36,
      radius = Math.abs(angle) > PAST ? BEHIND.radius + BEHIND.wide + BEHIND.wall : 46.4;
    return [-Math.cos(angle) * radius, Math.sin(angle) * radius];
  }),
  /** All it stands on, `[x, z]` in its own frame. */
  FOOT = [[COURT.east, COURT.north], [9, COURT.north], [9, -48.4], ...round, [9, 48.4], [9, COURT.south], [COURT.east, COURT.south]]; // prettier-ignore

/** @type {number[][]} The same in the campus, counter-clockwise. */
export const FOOTPRINT = (polygonArea(FOOT) < 0 ? [...FOOT].reverse() : FOOT).map(([x, z]) => [x + AT.x, z + AT.z]);

/** The ground that goes on level from the forecourt before it falls to the valley: the drives come in over it from the north and the south. */
export const SHELF = [[14, COURT.north - 14], [14, COURT.south + 12], [COURT.east + 9, COURT.south + 12], [COURT.east + 9, COURT.north - 14]].map(([x, z]) => [x + AT.x, z + AT.z]); // prettier-ignore
/** @param {number} x Of the campus. @returns {number} How high it lies there: with the upper forecourt, then with the lower. */
export const shelfAt = x => {
  const share = Math.min(1, Math.max(0, (x - AT.x - 44) / 8));
  return AT.y + LEVELS.plaza - 0.03 + (LEVELS.court - LEVELS.plaza) * share;
};

/** The planted banks past both ends of its front, for the south: behind the rows from `x0`, out to `x1` beyond `step`; from `knee`, where the stair behind the rows begins, they climb with it to the west, and from `bend` they fall to the forecourt. */
export const BANKS = Object.freeze({ x0: -4.5, x1: 14, knee: 1.2, bend: 3, step: 50, z1: 56 });
/** @param {number} x In its own frame. @returns {number} How high their earth lies there. */
export const bankTop = x => 0.8 + 0.5 * Math.max(0, BANKS.knee - x) - 1.3 * Math.min(1, Math.max(0, (x - BANKS.bend) / (11 - BANKS.bend)));

const place = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => [x + AT.x, z + AT.z]); // prettier-ignore
/** Where ways of the map come up to its forecourt, and how high it lies there: they end on it. */
export const APPROACHES = [
  { name: 'odeon north', y: AT.y + LEVELS.plaza - 0.03, points: place(20, COURT.north - 14, 46, COURT.north + 8) },
  { name: 'odeon court', y: AT.y + LEVELS.court - 0.03, points: place(46, COURT.north - 14, COURT.east + 6, COURT.north + 8) },
  { name: 'odeon south', y: AT.y + LEVELS.plaza - 0.03, points: place(20, COURT.south - 6, 46, COURT.south + 10) },
];

/** The earth heaped against the wall of the stairs behind the rows: from which angle to which, and how far out, for the south. */
export const HEAP = Object.freeze({ from: 0.93, to: 1.48, out: 53.4 });
const isBehindRows = (x, z) => {
  const angle = Math.abs(Math.atan2(z, -x));
  return angle > HEAP.from && angle < HEAP.to && Math.hypot(x, z) < HEAP.out;
};

/** @param {number} x @param {number} z Of the campus. @returns {boolean} Whether it is the Odeon's ground, its banks with it. */
export const isOdeon = (x, z) =>
  insidePolygon(FOOTPRINT, x, z) ||
  isBehindRows(x - AT.x, z - AT.z) ||
  (x - AT.x > BANKS.x0 && x - AT.x < BANKS.x1 && Math.abs(z - AT.z) > 44 && Math.abs(z - AT.z) < BANKS.z1);

/**
 * How high the land lies under it, metres over the square: beneath all that is built, so that nothing of it is seen.
 *
 * @param {number} x @param {number} z Of the campus.
 * @returns {number}
 */
export function landUnder(x, z) {
  const [px, pz] = [x - AT.x, z - AT.z];
  // right under the upper forecourt, on whose height whoever comes by its address is set down, and where the drives come in, or there would be a step
  const isEnd = pz < COURT.north + 5 || pz > COURT.south - 5;
  if (px > 14 && px < 42) return AT.y + LEVELS.plaza - (isEnd ? 0.06 : 0.15);
  if (px > 52 && isEnd) return AT.y + LEVELS.court - 0.06;
  if (px > 40) return AT.y + LEVELS.court - 0.5;
  if (px > 6) return AT.y + LEVELS.plaza - 0.5;
  // from the rows it falls before their ends, so that no bank comes through the walls there
  const under = LEVELS.plaza - 0.5 + Math.max(0, -3 - px) * 2.2,
    radius = Math.hypot(px, pz);
  return AT.y + Math.min(bankAt(radius) - 3.9, under);
}
