/**
 * The colours of a bird, place by place, from the short list its kind gives (bird-kinds.js), each a colour as it looks in daylight (hex, sRGB):
 * - `base`, and where they differ `back`, `belly`, `throat`, `neck`, `head`, `rump`, `tail`, `wing` (the coverts), `flight` (the flight feathers), `under` (the wing's
 *   lining); `nape` the back of the head and neck; `collar` a band about the root of the neck, `ruff` the loose feathers there;
 * - `edge`: how much paler each feather's rim is, 0 to 1, in the colour `fringe` if given; `speckle`: a spot at each tip;
 * - `tips` { colour, from, feathers, mirror }: the ends of so many outer primaries, with a pale spot near the end of the outer two; `trailing` the ends of the arm's
 *   feathers; `bars` two bands over the wing's coverts; `worn` their middle rows where the sun has bleached them, some more than others; `bases` the
 *   flight feathers nearer the wing than their ends, which shows from below; `tailBand` the end of the tail, `barred` narrow bands over the rest of it;
 * - `gloss`, `shine`: what the sheen of the upper side adds, and how strongly;
 * - `horn`, `leg`, `iris`, `ring` (round the eye), `spot` (on the lower jaw), `cere`, `comb`.
 *
 * @level part
 * @module
 */

import { dim, linearOfScreen } from '../../math/numbers/color.js';
import { hashNumber } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';

/**
 * A colour written 0xrrggbb as linear [r, g, b].
 *
 * @param {number} hex The colour (sRGB).
 * @returns {number[]} Linear.
 */
const linearOf = hex => [
  linearOfScreen(((hex >> 16) & 255) / 255),
  linearOfScreen(((hex >> 8) & 255) / 255),
  linearOfScreen((hex & 255) / 255),
];
/** The words of a plumage that `feathers` or a coat's one `color` takes the place of; its bare parts and its marks have others. */
export const FEATHER_COLOURS = [
  'base',
  'back',
  'belly',
  'throat',
  'neck',
  'head',
  'rump',
  'tail',
  'wing',
  'flight',
  'under',
  'collar',
  'ruff',
  'fringe',
  'speckle',
];
const TAIL_BARS = 9; // bands and the gaps between them, along a feather of the tail
const MORE = ['nape', 'trailing', 'bars', 'bases', 'worn', 'barred', 'tailBand', 'horn', 'leg', 'iris', 'ring', 'spot', 'cere', 'comb'];
/** Every word a plumage may be told. */
export const PLUMAGE_WORDS = [...FEATHER_COLOURS, ...MORE, 'tips', 'edge', 'gloss', 'shine'];

/**
 * The colours of one bird: its kind's, with its own laid over them, as functions of where a feather grows.
 *
 * @param {object} kind A row of `geometry/animals/bird-kinds.js`.
 * @param {{ feathers?: number, parts?: object, horn?: number, collar?: number, shade?: number, iris?: number }} [look] One bird's own
 *   colours: its plumage whole, or some `parts` of it by the names above, its bill and legs (`horn`), the collar round its neck, and
 *   how light or dark it is.
 * @returns {object} The colours of the body, of a feather and of the bare parts.
 */
export function plumageOf(kind, look = {}) {
  const row = { ...kind.plumage };
  if (look.feathers !== undefined)
    for (const name of FEATHER_COLOURS) if (name !== 'collar' && name !== 'ruff' && name !== 'fringe') delete row[name];
  if (look.feathers !== undefined) row.base = look.feathers;
  if (look.parts) Object.assign(row, look.parts);
  if (look.horn !== undefined) row.horn = row.leg = look.horn;
  if (look.collar !== undefined) row[row.ruff === undefined ? 'collar' : 'ruff'] = look.collar;
  if (look.iris !== undefined) row.iris = look.iris;
  const colours = {},
    shade = look.shade ?? 1;
  for (const name of [...FEATHER_COLOURS, ...MORE]) if (row[name] !== undefined) colours[name] = dim(linearOf(row[name]), shade);
  const tips = row.tips && {
      ...row.tips,
      colour: dim(linearOf(row.tips.colour), shade),
      mirror: linearOf(row.tips.mirror ?? row.tips.colour),
    },
    base = colours.base,
    wing = colours.wing ?? colours.back ?? base,
    flight = colours.flight ?? wing,
    edge = row.edge ?? 0.2,
    gloss = row.gloss ?? [0, 0, 0],
    shine = row.shine ?? 0;
  const sheen = (col, up, own) => {
      const k = shine * Math.max(0, up) * (0.35 + 0.65 * own);
      return [col[0] + gloss[0] * k * 0.06, col[1] + gloss[1] * k * 0.06, col[2] + gloss[2] * k * 0.06];
    },
    // a feather's rim: its own colour made paler, or the fringe's
    rim = (col, k = edge) =>
      colours.fringe ? mixed(col, colours.fringe, k) : mixed(col, [col[0] * 1.5 + 0.02, col[1] * 1.5 + 0.02, col[2] * 1.5 + 0.02], k);

  /**
   * The skin of the body. `at`: 0 the bill to 1 the nape, 2 the root of the neck, 3 the rump, 4 the end of the tail's coverts; `up`: the way it faces, -1 down to 1 up.
   */
  function body(at, up, own) {
    let col = base;
    if (colours.back) col = mixed(col, colours.back, sstep(0.05, 0.45, up) * sstep(1.8, 2.15, at) * (1 - sstep(2.95, 3.1, at)));
    if (colours.belly) col = mixed(col, colours.belly, sstep(-0.1, -0.7, up) * sstep(2.1, 2.5, at));
    if (colours.rump) col = mixed(col, colours.rump, sstep(0.1, 0.4, up) * sstep(2.72, 2.8, at) * (1 - sstep(3.3, 3.5, at)));
    if (colours.throat) col = mixed(col, colours.throat, sstep(0.75, 1.15, at) * (1 - sstep(1.7, 2.1, at)));
    if (colours.neck) col = mixed(col, colours.neck, sstep(0.7, 1.1, at) * (1 - sstep(1.75, 2.12, at)));
    if (colours.head) col = mixed(col, colours.head, 1 - sstep(0.85, 1.2, at));
    if (colours.nape)
      col = mixed(col, colours.nape, sstep(-0.25, 0.4, up) * sstep(0.45, 0.8, at) * (1 - sstep(1.55, 2.1, at)) * (0.72 + 0.28 * own));
    if (colours.collar) col = mixed(col, colours.collar, sstep(1.45, 1.62, at) * (1 - sstep(1.98, 2.16, at)));
    return sheen(dim(col, 0.93 + 0.14 * own), up, own);
  }
  /** A contour feather over that skin, t along it. */
  function contour(at, up, own, t) {
    const col = body(at, up, own);
    if (colours.speckle && t > 0.8) return mixed(col, colours.speckle, at > 2 ? 0.6 : 0.35);
    return t < 0.3 ? dim(col, 0.78) : t > 0.8 ? rim(col) : col;
  }
  /** A covert of the wing: `band` 0 the least, 1 the middle ones, 2 the greatest; `at` 0 at the wrist to 1 at the body. */
  function covert(band, at, own, t, k) {
    let col = dim(wing, 0.92 + 0.16 * own);
    if (colours.bars && ((band === 2 && t > 0.66) || (band === 1 && t > 0.7 && at > 0.35))) col = colours.bars;
    if (colours.worn && band < 2)
      col = mixed(col, colours.worn, (band ? 0.85 : 0.5) * sstep(0.25, 0.9, own) * sstep(0.02, 0.2, at) * sstep(0.2, 0.7, t));
    if (k < 0) col = dim(col, 0.9);
    return sheen(t < 0.3 ? dim(col, 0.8) : t > 0.85 ? rim(col) : col, 0.8, own);
  }
  /** A flight feather, by its place in the wing (bird-frame.js), t along it and k from its near edge to its far one. */
  function quill(feather, t, k, own) {
    let col = dim(flight, 0.94 + 0.12 * own);
    // towards the body the flight feathers take the wing's own colour, a little more with each
    const inner = feather.kind === 'tertial' ? 1 : feather.kind === 'secondary' ? sstep(0.35, 1, feather.at) : 0;
    if (colours.bases && feather.kind !== 'tertial')
      col = mixed(col, colours.bases, (1 - sstep(0.46, 0.7, t)) * (0.8 + 0.2 * own) * (feather.kind === 'primary' ? 1 : 0.6 * (1 - inner)));
    if (inner) col = mixed(col, wing, 0.7 * inner);
    if (k < 0) col = dim(col, 0.92);
    if (k === 0) col = dim(col, 0.8); // the shaft
    if (tips && feather.kind === 'primary') {
      const outer = (1 - feather.at) * 9; // 0 the outermost
      if (outer < tips.feathers) {
        const from = lerp(tips.from, 0.9, outer / tips.feathers);
        if (t > from) col = tips.colour;
        if (outer < 1.5 && t > 0.84 && t < 0.95) col = tips.mirror;
        else if (outer >= 1.5 && t > 0.97) col = tips.mirror;
      } else if (colours.trailing && t > 0.88) col = colours.trailing;
    } else if (colours.trailing && t > 0.86) col = colours.trailing;
    else if (t > 0.94) col = rim(col, edge * 0.6);
    return sheen(col, 0.7, own);
  }
  /** The lining of the wing, and its flight feathers from below. */
  const lining = own => dim(colours.under ?? wing, 0.94 + 0.12 * own);
  /** A feather of the tail, `out` from -1 to 1 across it. */
  function rectrix(out, t, k, own) {
    let col = dim(colours.tail ?? flight, 0.94 + 0.12 * own);
    if (colours.barred && (Math.floor((t + 0.02 * own) * TAIL_BARS) & 1) === 1) col = mixed(col, colours.barred, 0.7);
    if (k === 0) col = dim(col, 0.82);
    if (colours.tailBand && t > 0.78) col = colours.tailBand;
    else if (t > 0.94) col = rim(col, edge * 0.6);
    return sheen(col, 0.7, own);
  }
  const horn = colours.horn ?? linearOf(0x555049);
  return {
    body,
    contour,
    covert,
    quill,
    lining,
    rectrix,
    ruff: colours.ruff,
    horn,
    leg: colours.leg ?? horn,
    iris: colours.iris ?? linearOf(0x3a2415),
    ring: colours.ring,
    spot: colours.spot,
    cere: colours.cere,
    comb: colours.comb,
    speckled: !!colours.speckle,
  };
}

/**
 * A bird's own number for one feather of it, 0 to 1.
 *
 * @param {number} row The feather's row.
 * @param {number} n Its place in the row.
 */
export const ownOf = (row, n) => hashNumber(row * 17.31 + n * 3.77 + 0.5);
