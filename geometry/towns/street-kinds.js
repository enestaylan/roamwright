/**
 * The kinds of street a town of today has, as rows of numbers, and how a line of a street plan is read with them. A world adds rows
 * of its own or changes one for a single street.
 *
 * ```js
 * const street = streetLine({ kind: 'lane', points: [[0, 0], [80, 10]] });
 * ```
 *
 * @level place
 * @need an avenue, a side street, a lane or a quay with lanes, pavements and trees of the right width
 * @module
 */

/**
 * One kind of street.
 * @typedef {object} StreetKind
 * @property {number} lanes How many lanes of traffic, both ways together; 1 is one way.
 * @property {number} laneWidth A lane's width, metres.
 * @property {number} parking The width of a strip for standing cars along each side, metres; 0 for none.
 * @property {number | number[]} pavement The pavement's width, metres: one for both sides, or `[left, right]` seen along the line.
 * @property {'asphalt' | 'setts'} surface What the carriageway is laid with.
 * @property {'double' | 'dashed' | 'none'} centre The line between the two ways.
 * @property {number} trees Metres between the trees of one side; 0 for none.
 * @property {number} lamps Metres between the lamps of one side.
 * @property {boolean} signals Whether its junctions with streets of the same rank have traffic lights.
 */

/** The engine's own kinds of street ({@link StreetKind}). */
export const STREET_KINDS = Object.freeze({
  avenue: Object.freeze({
    lanes: 4,
    laneWidth: 3.1,
    parking: 2.2,
    pavement: 5.2,
    surface: 'asphalt',
    centre: 'double',
    trees: 9,
    lamps: 30,
    signals: true,
  }),
  street: Object.freeze({
    lanes: 2,
    laneWidth: 3.1,
    parking: 2.1,
    pavement: 3.7,
    surface: 'asphalt',
    centre: 'dashed',
    trees: 11,
    lamps: 27,
    signals: false,
  }),
  lane: Object.freeze({
    lanes: 1,
    laneWidth: 3.7,
    parking: 0,
    pavement: 2.1,
    surface: 'setts',
    centre: 'none',
    trees: 0,
    lamps: 24,
    signals: false,
  }),
  quay: Object.freeze({
    lanes: 2,
    laneWidth: 3.2,
    parking: 0,
    pavement: [3.7, 4.2],
    surface: 'asphalt',
    centre: 'dashed',
    trees: 10,
    lamps: 25,
    signals: true,
  }),
});

/** Heights of a street's parts over the ground at its middle, metres: the gutter, the kerb's top, the foot of the houses. */
export const STREET_LEVELS = Object.freeze({ gutter: -0.07, kerb: 0.06, houses: 0.11, dropped: -0.045 });

/** How broad a kerb stone is on top, metres. */
export const KERB_WIDTH = 0.16;

/**
 * A line of a street plan with all its numbers: its kind's, and its own where it names some.
 *
 * @param {{ points: number[][], kind?: string }} line The line: `[x, z]` points in metres, the name of its kind (`street` if it names
 *   none), and any of {@link StreetKind}'s properties that differ here.
 * @param {Object<string, StreetKind>} [kinds] The kinds it may name.
 * @returns {object} The line with every property of its kind, `half` (half its carriageway, metres) and `walks` (`[left, right]`, the
 *   widths of its pavements).
 */
export function streetLine(line, kinds = STREET_KINDS) {
  const kind = kinds[line.kind ?? 'street'];
  if (!kind) throw new RangeError(`Unknown kind of street "${line.kind}". Expected one of: ${Object.keys(kinds).join(', ')}`);
  const whole = { ...kind, ...line, kind: line.kind ?? 'street' };
  whole.half = (whole.lanes * whole.laneWidth) / 2 + whole.parking;
  whole.walks = Array.isArray(whole.pavement) ? whole.pavement : [whole.pavement, whole.pavement];
  return whole;
}
