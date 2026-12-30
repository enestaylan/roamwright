/**
 * A lantern: a glazed tent over an opening in a sloped roof, on a curb. From below a lined shaft with the sky in it, from above a frame of bars with its panes.
 * A sloped roof tells it as `lantern`; its opening is what its slopes leave free. Worker-safe.
 *
 * ```js
 * import { readLantern } from 'roamwright/geometry/premises/roof-lantern.js';
 * import { roundOpening, roundSlopes } from 'roamwright/geometry/premises/sloped-roof.js';
 *
 * const opening = roundOpening({ far: 1.5 });
 * export const roof = {
 *   kind: 'sloped',
 *   slopes: roundSlopes({ top: 5, low: 3, eaves: [[-5, -5], [-5, 5], [5, 5], [5, -5]], opening }),
 *   lantern: { outline: opening, foot: 4.4, curb: 0.5, rise: 0.6 },
 * };
 * // as the plan of a building reads it
 * const { edge, tip } = readLantern(roof.lantern, 'The hall');
 * ```
 *
 * @level part
 * @need a skylight on a tent roof, a glass lantern over a hall
 * @module
 */
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { insetPolygon, polygonCentre } from '../../math/plane/polygon.js';
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { lay } from './level-faces.js';

/** What a lantern has that says nothing of it: metres its curb stands over `foot`, the roof's height at the opening, metres it `rises` from there to its point; how thick its curb and its bars are; sRGB colours. */
export const LANTERN = Object.freeze({ outline: null, foot: null, curb: 0.3, rise: 0.8, thick: 0.12, bar: 0.03, colour: 0xe4e4e0, lining: 0xf1efe8, glass: 0x27323a }); // prettier-ignore

const LEVEL_FRAME = wallFrame([0, 0], [1, 0], 0).frame,
  WEIGHT = 0.75; // of the sky's light, what comes through its panes

/**
 * @param {object} told {@link LANTERN}, its `outline` and `foot` needed.
 * @param {string} where Whose it is.
 * @returns {object} With its `edge`, the height of its curb, its `tip` and `[x, z]` `middle`.
 */
export function readLantern(told, where) {
  const unknown = Object.keys(told).find(word => !(word in LANTERN));
  if (unknown) throw new TypeError(`${where}: a lantern has no word "${unknown}". It has ${Object.keys(LANTERN).join(', ')}.`);
  if (!told.outline || !Number.isFinite(told.foot)) throw new TypeError(`${where}: a lantern needs its \`outline\` and \`foot\``);
  const look = { ...LANTERN, ...told, outline: cleanOutline(told.outline) },
    edge = look.foot + look.curb;
  return { ...look, edge, tip: edge + look.rise, middle: polygonCentre(look.outline) };
}

const paneCorners = ({ outline, edge, tip, middle }) =>
  outline.map((from, i) => {
    const to = outline[(i + 1) % outline.length];
    return [[from[0], edge, from[1]], [to[0], edge, to[1]], [middle[0], tip, middle[1]]]; // prettier-ignore
  });

function layPanes(faces, lantern, looks) {
  faces.place(LEVEL_FRAME, OPEN_SKY);
  const { edge, tip, middle } = lantern;
  for (const [from, to] of paneCorners(lantern)) {
    const [ux, uz] = [(from[0] + to[0]) / 2 - middle[0], (from[2] + to[2]) / 2 - middle[1]],
      far = Math.hypot(ux, uz),
      heightAt = (x, z) => tip - ((tip - edge) * ((x - middle[0]) * ux + (z - middle[1]) * uz)) / (far * far);
    lay(faces, [[from[0], from[2]], [to[0], to[2]], middle], heightAt, looks); // prettier-ignore
  }
}

function layBars(faces, { outline, edge, tip, middle, bar, colour }) {
  faces.place(LEVEL_FRAME, OPEN_SKY);
  faces.use(SURFACE.metal, C(colour), 0.12, 5);
  outline.forEach(([x, z], i) => {
    const next = outline[(i + 1) % outline.length],
      point = (u, y, w) => faces.bar([u, y, w], [middle[0], tip, middle[1]], bar);
    point(x, edge + bar * 0.5, z);
    point((x + next[0]) / 2, edge + bar * 0.5, (z + next[1]) / 2);
    faces.bar([x, edge + bar * 0.5, z], [next[0], edge + bar * 0.5, next[1]], bar);
  });
}

const upright = (faces, outline, [low, high], looksIn) =>
  outline.forEach((corner, i) => {
    const next = outline[(i + 1) % outline.length],
      { frame, length } = looksIn ? wallFrame(next, corner, 0) : wallFrame(corner, next, 0);
    faces.place(frame, OPEN_SKY);
    faces.panel(0, low, length, high);
  });

/**
 * Inside the room, `lining` colours the shaft from the ceiling to the curb.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces @param {import('../builder/city-surface.js').CityFaces} panes @param {object} lantern Of {@link readLantern}.
 * @param {number} ceiling How high the ceiling round it is, metres.
 * @returns {object} The window it is for the room's light.
 */
export function buildLanternShaft(faces, panes, lantern, ceiling) {
  const { outline, edge, tip, lining, middle } = lantern;
  faces.use(SURFACE.paint, C(lining), 0.04, 0);
  upright(faces, outline, [ceiling, edge], true);
  // the roof has the same bars: the room's are a little thinner and hang a little under them, so that each is seen from its own side
  const { bar } = lantern,
    under = bar * 0.3;
  layBars(faces, { ...lantern, bar: bar * 0.9, edge: edge - under, tip: tip - under });
  for (const looks of [1, -1]) layPanes(panes, lantern, looks);
  const [w, h] = [0, 1].map(axis => Math.max(...outline.map(point => point[axis])) - Math.min(...outline.map(point => point[axis])));
  return { x: middle[0], y: Math.min(tip, edge), z: middle[1], w: w * 0.9, h: h * 0.9, nx: 0, ny: -1, nz: 0, weight: WEIGHT };
}

/**
 * Outside, `colour` sets the finish of the metal curb and bars.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces @param {import('../builder/city-surface.js').CityFaces} lids Its dark panes, for as long as its room is not there. @param {object} lantern
 */
export function buildLanternOutside(faces, lids, lantern) {
  const { outline, edge, foot, thick, colour, glass } = lantern,
    rim = insetPolygon(outline, -thick);
  faces.use(SURFACE.metal, C(colour), 0.2, 5);
  upright(faces, rim, [foot - thick, edge], false);
  outline.forEach((corner, i) => {
    const k = (i + 1) % outline.length;
    faces.place(LEVEL_FRAME, OPEN_SKY);
    lay(faces, [rim[i], rim[k], outline[k], corner], () => edge);
  });
  layBars(faces, lantern);
  lids.use(SURFACE.metal, C(glass), 0, 0);
  layPanes(lids, lantern, 1);
}
