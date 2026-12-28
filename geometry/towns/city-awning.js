/**
 * The awnings over the shops and windows of a town of today: canvas over ribs and a front bar, sagging a little between them, on folding
 * arms, on straight arms that let it drop steeply, or over the bows of a hood that is closed at its sides; plain, striped or edged, its
 * front hanging in scallops or straight, let down more or less far. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildAwning } from 'roamwright/geometry/towns/city-awning.js';
 *
 * const work = { walls: new CityFaces(), level: 0, dress: { awning: { colour: [0.02, 0.05, 0.2] }, wear: 0.3, seed: 4 } }; // as a house gives it
 * buildAwning(work, [0.3, 4.7], 3.4, 0.8); // on folding arms, as the house is dressed
 * buildAwning(work, [0.3, 4.7], 3.4, 1, { kind: 'drop', pattern: 'edged', edge: 'straight' });
 * buildAwning(work, [0.3, 1.9], 2.9, 1, { kind: 'hood', out: 0.9, fall: 0.9, pattern: 'plain' });
 * ```
 *
 * @level part
 * @need an awning over a shop or a window
 * @module
 */

import { SIDE, SURFACE } from '../builder/city-surface.js';
import { LEVEL } from './city-window.js';

const PALE = [0.72, 0.69, 0.6];
/**
 * How an awning is made; what is left out is as the kind has it.
 * @typedef {object} AwningForm
 * @property {'arms' | 'drop' | 'hood'} [kind='arms'] What carries it: folding arms, straight ones hinged under it, or bows.
 * @property {number} [out] How far it comes out when it is all let down, metres.
 * @property {number} [fall] How much lower its front hangs then than its back, metres.
 * @property {number} [hang=0.24] How far the front edge hangs from the bar, metres.
 * @property {'scallop' | 'straight'} [edge='scallop'] How that edge is cut.
 * @property {'plain' | 'striped' | 'wide' | 'edged'} [pattern] The cloth: one colour, breadths of two colours by turns, two and two, or one
 *   with a hem of the other. Most are striped and some plain if it is not given.
 * @property {number[]} [with] The other colour, linear; pale if not given.
 */

const KINDS = {
  arms: { out: 1.65, fall: 0.74, least: 1 / 3, rows: 3 },
  drop: { out: 1.05, fall: 1.15, least: 0.5, rows: 2 },
  hood: { out: 0.95, fall: 0.95, least: 1, rows: 6 },
};
/** The kinds of awning, by what carries them. */
export const AWNING_KINDS = Object.freeze(Object.keys(KINDS));
const HANGS = 0.24; // metres the front edge hangs down
const SAG = 0.035; // metres the canvas sinks between two ribs

// The front edge of the canvas over one breadth: its foot a round scallop of a few straight pieces, or straight.
function frontEdge(walls, [left, right], top, out, { hang, pieces }) {
  const at = share => [left + (right - left) * share, top - hang + (pieces > 1 ? 0.075 * (1 - Math.sin(share * Math.PI)) : 0)];
  for (let i = 0; i < pieces; i++) {
    const [a, b] = [at(i / pieces), at((i + 1) / pieces)];
    const front = [
      [a[0], a[1], out],
      [b[0], b[1], out],
      [a[0], top, out],
      [b[0], top, out],
    ];
    walls.face(front);
    walls.shade = 0.6;
    walls.face([1, 0, 3, 2].map(k => [front[k][0], front[k][1], out - 0.004]));
    walls.shade = 1;
  }
}

// The cloth that closes a hood at its two sides, from the wall to the bows.
function closeSides(walls, us, top, profile, rows) {
  const foot = profile(1)[0];
  for (const u of us)
    for (let k = 0; k < rows; k++) {
      const [[a, near], [b, far]] = [profile(k / rows), profile((k + 1) / rows)],
        face = [
          [u, top - foot, near],
          [u, top - foot, far],
          [u, top - a, near],
          [u, top - b, far],
        ],
        along = face.map(([, v, out]) => [out, v]);
      walls.shade = 0.85;
      walls.face(face, along);
      walls.face(
        [1, 0, 3, 2].map(n => face[n]),
        [1, 0, 3, 2].map(n => along[n]),
      );
      walls.shade = 1;
    }
}

const PATTERNS = {
  plain: () => false,
  striped: i => i % 2 === 1,
  wide: i => i % 4 > 1,
  edged: (i, last) => i === 0 || i === last,
};

/**
 * Builds an awning over a shop or a window, let down more or less far.
 *
 * @param {import('./city-window.js').HouseWork} work What it is added to; its cloth has the colour `dress.awning`.
 * @param {number[]} across Its left and right, metres along the front.
 * @param {number} top The height it is fixed at.
 * @param {number} lowered 0 to 1: how far it is let down.
 * @param {AwningForm} [form] How it is made.
 */
export function buildAwning({ walls, dress, level }, [u0, u1], top, lowered, form = {}) {
  const { kind = 'arms', hang = HANGS, edge = 'scallop' } = form,
    make = KINDS[kind];
  if (!make) throw new RangeError(`Unknown awning "${kind}". Expected one of: ${AWNING_KINDS.join(', ')}`);
  const down = make.least + lowered * (1 - make.least),
    out = (form.out ?? make.out) * down,
    fall = kind === 'arms' ? ((form.fall ?? make.fall) * (0.24 + lowered * 0.5)) / 0.74 : (form.fall ?? make.fall) * down,
    { awning, wear, seed } = dress,
    near = level === LEVEL.near,
    pattern = PATTERNS[form.pattern ?? (seed % 3 === 0 ? 'plain' : 'striped')],
    other = form.with ?? PALE,
    ribs = Math.max(1, Math.round((u1 - u0) / 1.5)),
    breadths = near ? ribs * Math.max(2, Math.round((u1 - u0) / ribs / 0.3)) : 1,
    rows = near ? make.rows : kind === 'hood' ? 2 : 1,
    // how far under its top and how far out the canvas is, from the wall to the front bar
    profile = t =>
      kind === 'hood'
        ? [fall * (1 - Math.cos((t * Math.PI) / 2)), 0.06 + (out - 0.06) * Math.sin((t * Math.PI) / 2)]
        : [fall * t, 0.06 + (out - 0.06) * t],
    // a place on the canvas: across, and from the wall to the front bar
    at = (i, k) => {
      const t = k / rows,
        between = Math.abs(Math.sin((i / breadths) * ribs * Math.PI)),
        [low, far] = profile(t);
      return [u0 + ((u1 - u0) * i) / breadths, top - low - (near ? SAG * between * Math.sin(t * Math.PI) * 1.6 : 0), far];
    };
  for (let i = 0; i < breadths; i++) {
    const colour = near && pattern(i, breadths - 1) ? other : awning.colour;
    walls.use(SURFACE.cloth, colour, wear * 0.8, seed);
    for (let k = 0; k < rows; k++) {
      const corners = [at(i, k + 1), at(i + 1, k + 1), at(i, k), at(i + 1, k)],
        along = corners.map(([u, , o]) => [u, o]);
      walls.face(corners, along);
      // from below, the day comes through it
      walls.shade = 0.75;
      walls.face(
        [2, 3, 0, 1].map(n => [corners[n][0], corners[n][1] - 0.006, corners[n][2]]),
        [2, 3, 0, 1].map(n => along[n]),
      );
      walls.shade = 1;
    }
    if (!hang) continue;
    const [left, right] = [at(i, rows)[0], at(i + 1, rows)[0]];
    if (near && form.pattern === 'edged') walls.use(SURFACE.cloth, other, wear * 0.8, seed);
    if (near) frontEdge(walls, [left, right], top - fall, out, { hang, pieces: edge === 'scallop' ? 4 : 1 });
    else walls.panel(left, top - fall - hang * 0.85, right, top - fall, out);
  }
  if (kind === 'hood') {
    walls.use(SURFACE.cloth, awning.colour, wear * 0.8, seed);
    closeSides(walls, [u0, u1], top, profile, rows);
  }
  if (level === LEVEL.far) return;
  walls.use(SURFACE.metal, [0.5, 0.5, 0.48], wear * 0.6, seed);
  // the box the canvas is rolled in, and the bar it hangs from
  if (kind !== 'hood') walls.slab([u0 - 0.04, u1 + 0.04], [top - 0.04, top + 0.12], [0, 0.17], SIDE.noBack);
  if (!near) return;
  walls.bar([u0, top - fall - 0.012, out - 0.03], [u1, top - fall - 0.012, out - 0.03], 0.018);
  if (kind === 'drop') {
    // a straight arm at each end, hinged at the wall where the front would come to rest
    for (const u of [u0 + 0.04, u1 - 0.04]) walls.bar([u, top - fall - 0.2, 0.05], [u, top - fall - 0.012, out - 0.03], 0.016);
    return;
  }
  if (kind === 'hood') return;
  // arms with an elbow, folded as far as the canvas is not let down
  const reach = Math.max(0.95, out * 0.576);
  for (const [u, turn] of [[u0 + 0.12, 1], [u1 - 0.12, -1], ...(ribs > 2 ? [[(u0 + u1) / 2, 1]] : [])]) {
    const half = out / 2,
      aside = Math.sqrt(Math.max(0.01, reach * reach - half * half)) * 0.75,
      elbow = [u + turn * aside, top - 0.1 - fall / 2, half + 0.05];
    walls.bar([u, top - 0.1, 0.1], elbow, 0.018);
    walls.bar(elbow, [u, top - fall - 0.02, out - 0.04], 0.015);
  }
}
