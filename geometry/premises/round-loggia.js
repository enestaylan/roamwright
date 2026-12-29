/**
 * What stands round a corner of a house, or round a point in the open: rings of level ground one lower than the other, flights of steps bent along them, a
 * balcony that rings over them, and a roof on thin columns. A quarter of a round in the corner of two wings, half a round before a door, a whole one as a
 * bandstand. It gives words for the `around` of a plan (docs/walk-in-buildings.md), and each of its parts can be had alone. Worker-safe.
 *
 * ```js
 * import { bentSteps, roundLoggia, roundPieces } from 'roamwright/geometry/premises/round-loggia.js';
 *
 * const middle = { at: [0, 0], from: Math.PI, sweep: Math.PI }; // half a round on the side of -z
 * export const around = roundLoggia(middle, {
 *   rings: [{ inner: 0, outer: 3, y: 0 }, { inner: 4, outer: 7, y: -0.6 }],
 *   steps: [{ outer: 4, inner: 3, y0: -0.6, y1: 0, steps: 4 }],
 *   roof: { outer: 6.5, under: 4 },
 *   columns: [{ radius: 6, many: 8, foot: -0.6 }],
 * });
 * export const only = { aprons: roundPieces(middle, { inner: 4, outer: 7 }), flights: [bentSteps(middle, { outer: 4, inner: 3, y0: -0.6, y1: 0 })] };
 * ```
 *
 * @level place
 * @need a round porch, a rotunda before a door, a bandstand, or steps that bend round a corner
 * @module
 */
import { cleanOutline, convexParts, cutBy } from '../../math/plane/polygon-cut.js';
import { polygonArea } from '../../math/plane/polygon.js';

const LEAST = 0.02, // square metres: what is smaller is left out
  EACH = Math.PI / 18, // radians of one piece, where none is told
  OFF = 0.012, // metres the straight edge of a piece of a loggia lies within its round at the most: no more is seen as a corner
  ON_ARC = 0.06; // metres: an edge this near to an arc is a piece of it

/**
 * A round, or a part of one: its middle, where it begins, how far it goes, and the house that stands in it.
 *
 * @typedef {object} RoundAbout
 * @property {number[]} at `[x, z]`, its middle, metres.
 * @property {number} [from=0] Where it begins, radians: 0 is +x, a quarter of a turn on is +z.
 * @property {number} [sweep] How far it goes from there, radians; a whole turn if not told.
 * @property {number} [pieces] In how many pieces each ring is laid; one for every ten degrees if not told.
 * @property {number[][]} [house] The outline of a house: what of a ring lies within it is left out.
 */

/**
 * A point of a round.
 *
 * @param {RoundAbout} round
 * @param {number} radius Metres from its middle.
 * @param {number} share How far along it, 0 to 1.
 * @returns {number[]} `[x, z]`.
 */
export function roundPoint(round, radius, share) {
  const { at, from = 0, sweep = Math.PI * 2 } = round,
    angle = from + sweep * share;
  return [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius];
}

const countOf = ({ sweep = Math.PI * 2, pieces }) => pieces ?? Math.max(1, Math.ceil(Math.abs(sweep) / EACH));

/**
 * A ring in pieces, each with an `outline` as an apron, a porch or a deck takes it, cut where the house begins.
 *
 * @param {RoundAbout} round
 * @param {object} ring
 * @param {number} [ring.inner=0] @param {number} ring.outer Metres from the middle.
 * @param {number[]} [ring.share=[0, 1]] Which part of the round it covers.
 * @param {object} [words={}] What each piece is told besides: `{ y, surface, colour }`.
 * @returns {object[]}
 */
export function roundPieces(round, { inner = 0, outer, share: [first, last] = [0, 1] }, words = {}) {
  const many = countOf(round),
    parts = round.house ? convexParts(cleanOutline(round.house)) : [];
  return Array.from({ length: many }, (_, i) => {
    const [a, b] = [i, i + 1].map(each => first + ((last - first) * each) / many),
      quad = [roundPoint(round, inner, a), roundPoint(round, inner, b), roundPoint(round, outer, b), roundPoint(round, outer, a)],
      piece = cleanOutline(inner ? quad : quad.slice(1));
    return parts.reduce((list, by) => list.flatMap(part => cutBy(part, by).outside), [piece]);
  })
    .flat()
    .filter(outline => Math.abs(polygonArea(outline)) > LEAST)
    .map(outline => ({ ...words, outline }));
}

/**
 * Steps that go up or down all along a round, as a row of `around.flights`.
 *
 * @param {RoundAbout} round
 * @param {object} flight What it is told besides goes on to the flight: `{ surface, colour, rail }`.
 * @param {number} flight.outer @param {number} flight.inner Metres from the middle: where they begin and where they end.
 * @param {number} flight.y0 @param {number} flight.y1 The heights there.
 * @param {number} [flight.steps] How many.
 * @param {number[]} [flight.share=[0, 1]] Which part of the round they cover.
 * @returns {object}
 */
export function bentSteps(round, { outer, inner, share: [first, last] = [0, 1], ...flight }) {
  const middle = (first + last) / 2,
    { sweep = Math.PI * 2 } = round;
  return {
    ...{
      round: round.at,
      from: roundPoint(round, outer, middle),
      to: roundPoint(round, inner, middle),
      spread: Math.abs(last - first) * Math.abs(sweep),
    },
    ...flight,
  };
}

// The edges of a piece that are no arc of its ring, a point of each: the cuts between two pieces and those along a wall, which want no rail.
function cutsOf({ at }, { inner, outer }, outline) {
  return outline.flatMap((point, i) => {
    const next = outline[(i + 1) % outline.length],
      far = [point, next].map(([x, z]) => Math.hypot(x - at[0], z - at[1])),
      isArc = [inner, outer].some(radius => far.every(each => Math.abs(each - radius) < ON_ARC));
    return isArc ? [] : [[(point[0] + next[0]) / 2, (point[1] + next[1]) / 2]];
  });
}

// The pieces of a ring whose top climbs from its brims to the ridge between them. Each climbs along its own middle, so that two meet at one height.
function climbingPieces(round, { inner, outer }, words, slope) {
  const { from = 0, sweep = Math.PI * 2 } = round,
    many = countOf(round),
    each = sweep / many,
    flat = Math.cos(each / 2), // of a radius, how far off the straight edge of a piece is
    ridge = inner ? (inner + outer) / 2 : 0,
    sides = inner ? [[outer, ridge], [inner, ridge]] : [[outer, 0]]; // prettier-ignore
  return Array.from({ length: many }, (_, i) => {
    const piece = { ...round, from: from + each * i, sweep: each, pieces: 1 };
    return sides.flatMap(([brim, top]) => {
      const climb = {
        from: roundPoint(piece, brim * flat, 0.5),
        to: roundPoint(piece, top * flat, 0.5),
        high: Math.abs(brim - top) * flat * slope,
      };
      return roundPieces(piece, { inner: Math.min(brim, top), outer: Math.max(brim, top) }, { ...words, climb });
    });
  }).flat();
}

/**
 * The whole of it, as the `aprons`, `flights`, `porches` and `decks` of a plan's `around`; add your own to each list.
 *
 * @param {RoundAbout} told In as many pieces as make it round to the eye, unless it says how many.
 * @param {object} parts Each may be left out.
 * @param {Array<{ inner?: number, outer: number, y: number, surface?: string, colour?: number }>} [parts.rings] Level ground.
 * @param {object[]} [parts.steps] As {@link bentSteps} takes them.
 * @param {{ inner?: number, outer: number, y: number, thick?: number, rail?: object }} [parts.balcony] One walks over it; its rail runs along its arcs alone.
 * @param {{ inner?: number, outer: number, under: number, thick?: number, slope?: number }} [parts.roof] `under` is the height of its underside; with a `slope` (metres up to a metre) its top climbs from both
 *   its brims to a ridge between them, from the one brim to the middle where it has no inner one.
 * @param {Array<{ radius: number, many?: number, shares?: number[], foot?: number, broad?: number, round?: boolean, surface?: string, colour?: number }>} [parts.columns] They go
 *   up to the roof: `many` of them evenly, or one at each of `shares`; `round: false` makes them square.
 * @returns {{ aprons: object[], flights: object[], porches: object[], decks: object[] }}
 */
export function roundLoggia(told, { rings = [], steps = [], balcony = null, roof = null, columns = [] }) {
  const widest = Math.max(1, ...[...rings, balcony, roof].map(ring => ring?.outer ?? 0)),
    round = {
      ...told,
      pieces: told.pieces ?? Math.ceil(Math.abs(told.sweep ?? Math.PI * 2) / Math.min(EACH, 2 * Math.acos(1 - OFF / widest))),
    },
    about = round.at,
    { inner: over = 0, outer: brim, slope = 0, ...lid } = roof ?? {},
    { thick = 0.4 } = lid,
    top = lid.under ?? balcony?.y ?? 3,
    look = ({ surface, colour }) => ({ ...(surface && { surface }), ...(colour !== undefined && { colour }) });
  return {
    aprons: rings.flatMap(({ inner, outer, ...words }) => roundPieces(round, { inner, outer }, words)),
    flights: steps.map(each => bentSteps(round, each)),
    porches: [
      ...(roof ? (slope ? climbingPieces : roundPieces)(round, { inner: over, outer: brim }, { ...lid, thick, about }, slope) : []),
      ...columns.map(({ radius, many = 6, foot = 0, broad = 0.4, shares, round: isRound = true, ...own }) => ({
        // what holds them is hidden in the roof
        ...{ outline: hidden(roundPoint(round, radius, 0.5)), y: foot, under: top - foot + thick * 0.4, thick: thick * 0.2, ...look(lid) },
        piers: {
          ...{ size: [broad, broad], round: isRound, ...look(own) },
          places: (shares ?? Array.from({ length: many }, (_, i) => (i + 0.5) / many)).map(share => roundPoint(round, radius, share)),
        },
      })),
    ],
    decks: balcony
      ? roundPieces(round, balcony).map(({ outline }) => {
          const { inner: _, outer: __, ...words } = balcony;
          return { ...words, about, outline, open: cutsOf(round, { inner: 0, ...balcony }, outline) };
        })
      : [],
  };
}

const hidden = ([x, z]) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => [x + u * 0.15, z + v * 0.15]); // prettier-ignore
