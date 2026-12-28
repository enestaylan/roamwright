/**
 * What was worn on heads before the caps of today: a cloth wound round and round over a cap, a tall cap of felt, one whose end falls down the back, a skullcap,
 * a soft flat bonnet, a round hat with a brim, a cap edged with fur. Each is a crown of numbers with a wound cloth, a rolled edge, a brim or a fall to it, so that
 * other numbers make another: a rank's, a trade's, a people's. A look has one as `has: [['turban', 0xe8e2d4, { turns: 9 }]]` (crowd-today.js).
 *
 * ```js
 * // a wide hat of straw for work in the field, from the numbers of a round one
 * const look = { name: 'reaper', does: ['walk'], wears: [{ cut: 'tunic', colour: 0x8a7a5a }], has: [['round hat', 0xc8a860, { cloth: 'knit', brim: { out: 0.17, droop: 0.03 } }]] };
 * const { half } = crownOfOld('round hat'); // half its breadth and half its depth, metres
 * ```
 *
 * @level part
 * @need a turban, a tall felt cap, a beret, a brimmed hat or a fur cap on somebody's head
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { crown, onCrown, onHead } from './headwear-crown.js';
import { PART } from './sewn-lines.js';

const TAU = Math.PI * 2,
  FREE = 32000,
  level =
    (front, back = front) =>
    a =>
      (front + back) / 2 + ((front - back) / 2) * Math.cos(a); // a rim, higher before than behind

/**
 * One kind, all in metres on somebody 1.8 m high (the crown of the bare head lies at 1.80, the eyes at 1.66).
 *
 * @typedef {object} HeadwearRow
 * @property {import('./headwear-crown.js').Crown} crown Its cap: what the hair is pressed under.
 * @property {number} [gores] Of how many pieces the cap is sewn.
 * @property {string} [cloth] `wool`, `cloth` (linen), `silk`, `knit`, `hide` or `fur`.
 * @property {number} [inner] The cap's own colour, 0xrrggbb, where the first colour is that of what is round it.
 * @property {object} [wound] The cloth wound round it: `out`, how far it stands out, `tall`, from its lower edge to its upper, `turns`, `up`, how far its
 *   middle lies over the rim, `cross`, how much its windings climb to the middle of the brow, `loose`, 0 to 1, how unevenly they lie.
 * @property {object} [edge] A rolled or turned-up edge: `out`, `tall`, `cloth`, `colour`.
 * @property {object} [brim] `out`, `droop`, `curl`, how much its rim turns up.
 * @property {object} [fall] An end that falls from the top down the back: `long`, `wide`.
 */

/** @type {Record<string, HeadwearRow>} */
const ROWS = {
  turban: {
    crown: { half: [0.0895, 0.105], middle: 0, top: 1.872, rim: level(1.712, 1.682), round: [0.72, 1] },
    gores: 8,
    cloth: 'wool',
    inner: 0x7d1f1b,
    wound: { out: 0.066, tall: 0.125, turns: 7, up: 0.05, cross: 0.55, loose: 0.35 },
  },
  'small turban': {
    crown: { half: [0.0895, 0.105], middle: 0, top: 1.832, rim: level(1.714, 1.68), round: [0.62, 1] },
    cloth: 'wool',
    inner: 0x6a5a48,
    wound: { out: 0.036, tall: 0.075, turns: 4, up: 0.03, cross: 0.75, loose: 0.8 },
  },
  'felt cap': {
    crown: { half: [0.09, 0.106], middle: -0.004, top: 1.965, rim: level(1.71, 1.684), round: [0.42, 1.25] },
    cloth: 'wool',
    edge: { out: 0.009, tall: 0.03 },
  },
  'sleeve cap': {
    crown: { half: [0.0895, 0.106], middle: -0.004, top: 1.975, rim: level(1.712, 1.684), round: [0.16, 1.05] },
    cloth: 'wool',
    edge: { out: 0.006, tall: 0.045, cloth: 'silk', colour: 0xa8812f },
    fall: { long: 0.42, wide: 0.088 },
  },
  skullcap: {
    crown: { half: [0.0885, 0.104], middle: -0.006, top: 1.814, rim: level(1.744, 1.7), round: [0.52, 1] },
    gores: 4,
    cloth: 'cloth',
  },
  bonnet: {
    crown: {
      half: [0.0895, 0.105],
      middle: 0,
      top: 1.826,
      rim: level(1.712, 1.69),
      round: [0.5, 1],
      full: (a, t) => 1 + (0.42 + 0.1 * Math.sin(a)) * sstep(0, 0.45, t) * sstep(1.02, 0.6, t), // a soft bag of cloth, drawn into its band
    },
    cloth: 'wool',
    edge: { out: 0.003, tall: 0.022 },
  },
  'round hat': {
    crown: { half: [0.0895, 0.106], middle: 0, top: 1.858, rim: level(1.716, 1.706), round: [0.3, 1] },
    cloth: 'wool',
    edge: { out: 0.0025, tall: 0.02, cloth: 'silk', colour: 0x191613 },
    brim: { out: 0.068, droop: 0.012, curl: 0.01 },
  },
  'fur cap': {
    crown: { half: [0.0895, 0.106], middle: -0.002, top: 1.87, rim: level(1.71, 1.682), round: [0.5, 1.1] },
    gores: 6,
    cloth: 'wool',
    edge: { out: 0.03, tall: 0.062, cloth: 'fur', colour: 0x3a2a1c },
  },
};

/** What a look may name in its `has`, and `crownOfOld` be asked for. */
export const HEADWEAR_NAMES = Object.freeze(Object.keys(ROWS));

const PARTS = ['crown', 'wound', 'edge', 'brim', 'fall'];
// A kind with other numbers: those of its parts one by one, so that what is not said stays.
function rowOf(name, own) {
  const row = ROWS[name];
  if (!row || !own) return row;
  const out = { ...row, ...own };
  for (const part of PARTS) if (row[part] && own[part]) out[part] = { ...row[part], ...own[part] };
  return out;
}

/**
 * The crown the hair is pressed under.
 *
 * @param {string} name One of {@link HEADWEAR_NAMES}; any other has none.
 * @param {Partial<HeadwearRow>} [own] What is told of it.
 * @returns {import('./headwear-crown.js').Crown | undefined}
 */
export const crownOfOld = (name, own) => rowOf(name, own)?.crown;

// The cloth wound round a cap: a ring as thick as it is wound, whose windings climb to the middle of the brow, each over the one below it.
function wind({ made, low, cloth }, { crown: shape }, colour, { out, tall, turns, up, cross, loose }) {
  const around = low ? 14 : 60,
    rings = low ? 6 : Math.min(40, Math.round(turns * 5)),
    from = -0.62 * Math.PI,
    to = 0.7 * Math.PI,
    lift = (a, s) => turns * s - cross * Math.cos(a) + loose * (0.22 * Math.sin(2 * a + 1.3) + 0.16 * Math.sin(3 * a + 4 * s)),
    // from the hollow between two windings (0) to the back of one (1)
    swell = phase => Math.sqrt(Math.max(0, 1 - (2 * (phase - Math.floor(phase)) - 1) ** 2)),
    rows = [];
  for (let i = 0; i < around; i++) {
    const a = (i / around) * TAU;
    rows.push(
      Array.from({ length: rings + 1 }, (_, j) => {
        const s = j / rings,
          q = lerp(from, to, s),
          [ox, , oz] = onCrown(shape, a, 0),
          k = 1 + 0.06 * Math.cos(2 * a + 0.4) * loose,
          thick = low ? 0 : 0.17 * (swell(lift(a, s)) - 0.6),
          reach = out * (0.42 + 0.58 * Math.cos(q)) * k + out * thick * Math.max(0.2, Math.cos(q));
        return [
          ox + Math.sin(a) * reach,
          shape.rim(a) + up + (tall / 2) * (1 + thick) * Math.sin(q) + 0.004 * loose * Math.sin(a * 2 + 0.7),
          oz + Math.cos(a) * reach,
        ];
      }),
    );
  }
  onHead(made, rows, {
    round: true,
    colour: (i, j) => dim(colour, (low ? 0.95 : 0.66 + 0.34 * swell(lift((i / around) * TAU, j / rings))) * (j ? 1 : 0.6)),
    tag: cloth,
  });
}

// A band round the foot of a crown, rolled or turned up, or of fur.
function edgeOf({ made, low }, { crown: shape }, colour, tag, { out, tall }) {
  const around = low ? 12 : 48,
    up = low ? 3 : 7,
    rows = [];
  for (let i = 0; i < around; i++) {
    const a = (i / around) * TAU;
    rows.push(
      Array.from({ length: up + 1 }, (_, j) => {
        const q = (j / up) * Math.PI,
          at = onCrown(shape, a, 0, 0.001 + out * Math.sin(q) ** 0.6);
        at[1] = shape.rim(a) - 0.003 + (tall * (1 - Math.cos(q))) / 2;
        return at;
      }),
    );
  }
  onHead(made, rows, {
    round: true,
    colour: (_i, j) => dim(colour, j ? 1 : 0.5),
    tag,
    lines: (i, j) => [Math.round((j / up) * tall * 1000), FREE, FREE, Math.round(rows[i][j][1] * 1000)],
    cut: [0, PART.collar, 0, 0],
  });
}

function brimOf({ made, low }, { crown: shape }, colour, tag, { out, droop, curl }) {
  const around = low ? 14 : 56,
    rows = [];
  for (let i = 0; i < around; i++) {
    const a = (i / around) * TAU,
      at = (s, thick) => {
        const p = onCrown(shape, a, 0, out * s);
        p[1] =
          shape.rim(a) + 0.006 - droop * s * (1 + 0.5 * Math.cos(2 * a)) + curl * s ** 5 * (1 + 0.6 * Math.cos(2 * a + Math.PI)) + thick;
        return p;
      };
    rows.push([
      at(0, -0.002),
      at(0.55, -0.002),
      at(1, -0.0015),
      at(1.012, 0),
      at(1, 0.0015),
      at(0.8, 0.002),
      at(0.45, 0.002),
      at(0, 0.002),
    ]);
  }
  onHead(made, rows, { round: true, colour: (_i, j) => dim(colour, j < 3 ? 0.6 : 1), tag });
}

// An end of felt, flat and double, that folds over the top of a tall cap and falls down the back.
function fallOf({ made, low }, { crown: shape }, colour, tag, { long, wide }) {
  const rows = [],
    down = low ? 5 : 14,
    line = Array.from({ length: down + 1 }, (_, j) => {
      const s = j / down,
        over = Math.min(1, s / 0.18) * (Math.PI / 2), // over the edge of the top, then down
        behind = shape.half[1] + 0.012 + 0.02 * Math.sin(over) + 0.05 * sstep(0.55, 1, s);
      return [
        shape.top - 0.012 + 0.018 * Math.cos(over) - long * Math.max(0, s - 0.1) * 1.1,
        shape.middle - lerp(shape.half[1] * 0.35, behind, Math.sin(over)),
      ];
    });
  for (const [across, thick] of [
    [-1, 0],
    [-0.55, 0.004],
    [0, 0.005],
    [0.55, 0.004],
    [1, 0],
    [0.55, -0.004],
    [0, -0.005],
    [-0.55, -0.004],
  ])
    // prettier-ignore
    rows.push(line.map(([y, z], j) => [across * wide * (1 + 0.12 * (j / down)), y - Math.min(0, thick) * 0.3, z - thick]));
  onHead(made, rows, { round: true, colour: (i, j) => dim(colour, i > 4 ? 0.7 : 1 - 0.1 * Math.abs(Math.sin(j * 0.9))), tag });
}

// One of them on a head: the cap, and what is round it.
function put(name) {
  return (kit, _sx, colour, _eyes, own) => {
    const row = rowOf(name, own),
      cap = row.inner === undefined ? colour : C(row.inner),
      { edge } = row;
    crown(kit, row.crown, { colour: cap, tag: kit[row.cloth], panels: row.gores ?? 0 });
    if (row.brim) brimOf(kit, row, cap, kit[row.cloth], row.brim);
    if (row.fall) fallOf(kit, row, cap, kit[row.cloth], row.fall);
    if (edge) edgeOf(kit, row, edge.colour === undefined ? dim(cap, 0.9) : C(edge.colour), kit[edge.cloth ?? row.cloth], edge);
    if (row.wound) wind(kit, row, colour, row.wound);
  };
}

/** Each by its name, as the wardrobe of a crowd puts it on (carried-today.js). @type {Readonly<Record<string, Function>>} */
export const HEADWEAR_OF_OLD = Object.freeze(Object.fromEntries(HEADWEAR_NAMES.map(name => [name, put(name)])));
