/**
 * A helm that hides the whole head: a rim over the brow, a slit closed with mesh, plates down the cheeks with breaths cut between them, and a neck guard of lames that lie
 * one over the other down the nape. Built onto the head of a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).
 *
 * ```js
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { lamedHelm } from 'roamwright/geometry/people/lamed-helm.js';
 *
 * const { buildBody } = createFigureBuilder({ worn: figure => lamedHelm(figure, { metal: 0xa08250, lames: { many: 5 } }) });
 * const champion = buildBody({ garb: 'armor', helm: 1 }, 2, 0);
 * ```
 *
 * Metres from the middle of the head of a person of size 1. A band is told as `[top, foot, wide, deep]`: the heights of its two edges, and half its breadth and depth at the
 * upper one.
 *
 * @level part
 * @need a closed helm with a mesh over the eyes and a neck guard
 * @module
 */
import { HEAD } from '../bodies/figure-bones.js';
import { paint } from '../builder/stuff.js';
import { loft } from './figure-sculpt.js';

const FRONT = Math.PI / 2, // the way the face looks, as an angle round the head
  LEANS = -0.003, // how far behind the head's middle the bands stand
  // How a band's lower edge is cut and bent, for each metre that it lies under the middle of the head: `rise` how much lower the middle of the face and the nape hang than the
  // sides, `tuck` how far the cheeks go back under the jaw and `narrow` how much closer they come, `beak` how much lower the ridge before the nose is (metres).
  HANG = { rise: 0.23, tuck: 0.27, narrow: 1.2, beak: 0.005 },
  RIM = { band: [0.036, 0.013, 0.101, 0.132], flare: 0.003, round: 1.58 },
  MESH = { band: [0.013, -0.012, 0.102, 0.128], bars: 13, apart: 0.19, thick: 0.019, cross: [0.001, -0.003, 0.103, 0.129], round: 1.34 },
  BROW = { band: [-0.011, -0.055, 0.103, 0.132], flare: 0.003, round: 1.64 },
  BREATHS = { band: [-0.055, -0.068, 0.106, 0.135], flare: 0.001, bars: 11, apart: 0.3, thick: 0.11 },
  CHEEKS = { band: [-0.068, -0.122, 0.107, 0.136], flare: 0.003, round: 1.64 },
  LAMES = { many: 4, band: [0.022, -0.023, 0.098, 0.117], lower: 0.036, wider: 0.009, deeper: 0.012, flare: 0.016, round: FRONT + 0.13 };

/** Bends a point of a band as a helm's lower edge is. */
function hung(point, angle, [height]) {
  const depth = Math.max(0, -height),
    ahead = Math.sin(angle);
  point[1] -= depth * HANG.rise * Math.abs(ahead);
  if (ahead <= 0) return;
  point[2] -= depth * HANG.tuck * ahead;
  point[0] *= 1 - depth * HANG.narrow;
  point[1] -= HANG.beak * ahead ** 6;
}

/**
 * Builds it.
 *
 * @param {object} figure The figure being made: its `body`, `lod`, and `HY`, how high its head stands.
 * @param {object} [options] Each of the rows below may be told in part; the rest of it stays.
 * @param {import('../builder/stuff.js').Stuff} [options.metal] The plates: the figure's own metal if not said,
 * @param {import('../builder/stuff.js').Stuff} [options.edge] the rim over the brow, where it is rubbed,
 * @param {import('../builder/stuff.js').Stuff} [options.mesh] and what closes the slit.
 * @param {number} [options.shadow] How bright every other lame is beside its neighbours, so that they can be told apart.
 * @param {object} [options.rim] The rim over the brow: `band`, `flare` (how much wider its foot is) and `round` (how far it goes to either side, radians).
 * @param {object} [options.slit] The mesh: so many upright `bars`, so far `apart` and so `thick` (radians), and a `cross` bar.
 * @param {object} [options.brow] The plate under the slit.
 * @param {object} [options.breaths] The bars between the plates, with holes to breathe through between them.
 * @param {object} [options.cheeks] The plate over cheeks and jaw.
 * @param {object} [options.lames] The neck guard: how `many`, the `band` of the first, and how much `lower`, `wider` and `deeper` each next one is.
 */
export function lamedHelm(
  figure,
  { metal = figure.metal, edge = figure.metalEdge, mesh = 0x332e29, shadow = 0.89, rim, slit, brow, breaths, cheeks, lames } = {},
) {
  const { body, HY: headHeight, lod } = figure,
    plate = paint(body, metal),
    dark = paint(body, mesh),
    shaded = plate.map(c => c * shadow),
    eyes = { ...MESH, ...slit },
    breath = { ...BREATHS, ...breaths },
    neck = { ...LAMES, ...lames };
  if (!lod) body.tags.set(shaded, body.tags.get(plate));
  const band = ([top, foot, wide, deep], flare, from, to, colour, segments) =>
      loft(
        body,
        0,
        headHeight,
        LEANS,
        [
          [top, wide, deep, 0, 0, colour, HEAD],
          [foot, wide + flare, deep + flare, 0, 0, colour, HEAD],
        ],
        segments,
        { a0: from, a1: to, lay: hung },
      ),
    before = ({ band: form, flare = 0, round }, colour, segments) => band(form, flare, FRONT - round, FRONT + round, colour, segments),
    bars = ({ band: form, flare = 0, bars: many, apart, thick }, colour, segments) => {
      for (let i = 0; i < many; i++) {
        const at = FRONT + (i - (many - 1) / 2) * apart;
        band(form, flare, at - thick, at + thick, colour, segments);
      }
    };
  before({ ...RIM, ...rim }, paint(body, edge), 20);
  bars(eyes, dark, 1);
  before({ band: eyes.cross, round: eyes.round }, dark, 16);
  before({ ...BROW, ...brow }, plate, 20);
  bars(breath, plate, 2);
  before({ ...CHEEKS, ...cheeks }, plate, 20);
  const [top, foot, wide, deep] = neck.band;
  for (let i = 0; i < neck.many; i++)
    band(
      [top - i * neck.lower, foot - i * neck.lower, wide + i * neck.wider, deep + i * neck.deeper],
      neck.flare,
      FRONT + Math.PI - neck.round,
      FRONT + Math.PI + neck.round,
      i % 2 ? plate : shaded,
      16,
    );
}
