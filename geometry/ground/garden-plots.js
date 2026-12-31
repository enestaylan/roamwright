/**
 * Small gardens side by side, as gardeners dig them on spare ground: beds of a few metres that lie along one direction, none quite square, some green and some turned over not long ago, each with
 * its plants in lines. It gives the rows for what lays the ground, for its cover and for its plants. Worker-safe.
 *
 * ```js
 * import { gardenPlots } from 'roamwright/geometry/ground/garden-plots.js';
 *
 * const plots = gardenPlots({ beds: [[0, 0, 9, 6, 0], [11, 1, 8, 6, 1]], turn: 0.13 });
 * console.log(plots.areas.length, plots.rows.length); // for createLaidLand and plantWays
 * ```
 *
 * @level part
 * @need vegetable beds or allotments with uneven edges and rows of plants
 * @module
 */
import { insetPolygon } from '../../math/plane/polygon.js';
import { LOT_COVER, LOT_TURF, LOT_WEEDS, raggedOutline, roundAbout } from './bare-lot.js';

const CORNERS = [[-1, -1], [-1, 1], [1, 1], [1, -1]], // prettier-ignore
  ASTRAY = 0.55, // metres a corner lies off the square at most
  ROWS_APART = 1.3, // metres from one line of plants to the next
  RIM = 0.45; // metres of bare soil round them

/** What a bed is of, `dug` or `green`: its `ground`, how that is covered, and what share of its plants stands. */
export const PLOTS = Object.freeze({
  dug: {
    ground: { surface: 'soil', colour: 0x6b543b, wear: 0.6 },
    cover: { soft: 0.9, dry: 0.7, damp: 0.12, stony: 0, worn: 1, tones: { earth: 0x7a6046 } },
    chance: 0.3,
  },
  green: {
    ground: { surface: 'grass', colour: 0x59683a, wear: 0.4 },
    cover: { soft: 0.9, dry: 0.25, damp: 0.4, stony: 0, worn: 0.45, tones: { grass: 0x566a35, straw: 0x6f7741 } },
    chance: 0.9,
  },
});

// The ground they were dug in, trodden between them, with weeds along its rim.
function clearingOf(outline, cover) {
  const points = roundAbout(outline);
  return {
    area: { ...LOT_TURF, points: insetPolygon(points, -3) ?? points },
    cover: { ...LOT_COVER, soft: 2.6, dry: 0.86, stony: 0.18, worn: 0.6, ...cover, points },
    row: { line: [...points, points[0]], width: 0, plants: LOT_WEEDS },
  };
}

const swing = (i, k) => ASTRAY * Math.sin(i * 5.3 + k * 2.1);

/**
 * @param {object} garden
 * @param {number[][]} garden.beds `[x, z, long, deep, is it green]` each: its middle and its size, metres; 1 for a green one, 0 for one turned over.
 * @param {number} [garden.turn=0] Which way they lie, radians from east towards south.
 * @param {string[][]} [garden.crops] The kinds in a line, by the names `plantWays` is to give back; the lines of the beds go through them.
 * @param {number[][]} [garden.clearing] The outline of the ground they were dug in, `[x, z]`: worn between the beds, weeds along its rim.
 * @param {object} [garden.cover] How that is covered, over what is usual: the fields of an area of `createNaturalCover`.
 * @returns {{ areas: object[], cover: object[], rows: object[] }} As `bareLot` gives them.
 */
export function gardenPlots({
  beds,
  turn = 0,
  clearing,
  cover: trodden = {},
  crops = [['yarrow', 'yarrow', 'underwood'], ['underwood'], ['bunchGrass', 'yarrow']],
}) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    plots = beds.map(([x, z, long, deep, isGreen], i) => {
      const at = (u, v) => [x + u * cos - v * sin, z + u * sin + v * cos],
        { ground, cover, chance } = isGreen ? PLOTS.green : PLOTS.dug,
        points = CORNERS.map(([u, v], k) => at((u * long) / 2 + swing(i, k), (v * deep) / 2 + swing(i, k + 4))),
        lines = Math.max(1, Math.floor((deep - 2 * RIM) / ROWS_APART) + 1);
      return {
        area: { ...ground, points: raggedOutline(points, { reach: 0.4, seed: i + 2 }) },
        cover: { ...cover, points },
        rows: Array.from({ length: lines }, (_, k) => {
          const v = -deep / 2 + RIM + k * ROWS_APART,
            [from, to] = [-long / 2 + RIM + swing(i, k) * 0.6, long / 2 - RIM + swing(k, i) * 0.6];
          return {
            line: [at(from, v), at(to, v + swing(i, k) * 0.3)],
            width: 0,
            plants: [{ kinds: crops[(i + (k >> 1)) % crops.length], every: 0.7, back: 0, deep: 0.12, loose: 0.1, chance, needs: 0.2, size: [0.4, 0.75] }], // prettier-ignore
          };
        }),
      };
    });
  const round = clearing ? [clearingOf(clearing, trodden)] : [];
  return {
    areas: [...round, ...plots].map(({ area }) => area),
    cover: [...round, ...plots].map(({ cover }) => cover),
    rows: [...round.map(({ row }) => row), ...plots.flatMap(({ rows }) => rows)],
  };
}
