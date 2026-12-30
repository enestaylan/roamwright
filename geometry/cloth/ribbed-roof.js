/**
 * A roof of cloth over bent ribs, as over an open-air stage or a market: a skin that dips from rib to rib and is cut in a bow at its free edge, and sheets of cloth that hang under it
 * from lines between the ribs. Built into a builder that keeps tags (`clothBuilder`), so that the sheets stir in the wind. Worker-safe.
 *
 * ```js
 * import { clothBuilder } from 'roamwright/geometry/cloth/hung-cloth.js';
 * import { ribbedRoof } from 'roamwright/geometry/cloth/ribbed-roof.js';
 *
 * const rib = z => Array.from({ length: 9 }, (_, i) => [i * 2, 4 + Math.sin((i / 8) * Math.PI) * 3, z]);
 * const cloth = clothBuilder();
 * ribbedRoof(cloth, { ribs: [rib(-8), rib(0), rib(8)], sheets: { rows: 5 } });
 * ```
 *
 * @level part
 * @need a stretched roof, a tent over a stand or a stage, sheets of cloth hung under a roof against sun and echo
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { CLOTH_HOLD, clothTag } from './cloth-tags.js';
import { hungCloth } from './hung-cloth.js';

/** What such a roof is that does not say; metres. */
export const RIBBED_ROOF = Object.freeze({
  colour: 0xeee7d8,
  /** How far the skin hangs lower half-way between two ribs. */
  dip: 1.1,
  /** How deep its free edge is cut between two ribs, at the ribs' first points and at their last. */
  bow: 2.6,
  bowEnd: 0,
  /** Metres from a rib's line up to the skin over it. */
  over: 0.12,
  /** Cells of the skin from rib to rib, and along a rib. */
  cells: Object.freeze([10, 18]),
  /** The sheets under it: `rows` lines from rib to rib between the shares `from` and `to` of the ribs' length, each sheet `wide` and `long`, shorter by up to `ragged` of that, `gap` between two; or `swags`, that are held at their two upper corners and fall in a loop between them, `sag` deep. A list hangs several sets; `null` for none. */
  sheets: null,
  /** Whether the skin itself is built, or only what hangs under it. */
  skin: true,
});
const SHEETS = Object.freeze({
  rows: 8,
  from: 0.2,
  to: 0.9,
  wide: 1.1,
  long: 1.7,
  ragged: 0.45,
  gap: 0.12,
  under: 0.9,
  colour: 0xe2d6bd,
  missing: 0.05,
  kind: 'strips',
  sag: 0.9,
});

const mix = (a, b, share) => a.map((value, axis) => value + (b[axis] - value) * share);

// A point at a share of a line's points.
function along(line, share) {
  const at = Math.max(0, Math.min(1, share)) * (line.length - 1),
    i = Math.min(line.length - 2, Math.floor(at));
  return mix(line[i], line[i + 1], at - i);
}

/**
 * Builds it.
 *
 * @param {ReturnType<import('./hung-cloth.js').clothBuilder>} builder
 * @param {Partial<typeof RIBBED_ROOF> & { ribs: number[][][], bows?: number[], seed?: number }} o `ribs`, each a line of `[x, y, z]` from the free edge inward, side by side in one order;
 *   `bows`, how deep the edge of each bay is cut in place of `bow`; `seed` of the sheets.
 * @returns {{ skinAt: (bay: number, across: number, share: number) => number[], sheets: number }} A place of the skin: the bay, how far from its first rib to its second and how far along
 *   them, 0 to 1; and how many sheets hang.
 */
export function ribbedRoof(builder, { ribs, bows = [], seed = 5, ...options }) {
  const { colour, dip, bow, bowEnd, over, cells, sheets: told, skin } = { ...RIBBED_ROOF, ...options },
    random = mulberry32(seed),
    cloth = C(colour);
  function skinAt(bay, across, share) {
    const [one, other] = [ribs[bay], ribs[bay + 1]],
      hang = 4 * across * (1 - across),
      long = Math.hypot(...one[0].map((value, axis) => value - one.at(-1)[axis])) || 1,
      // its edges are cut in a bow, and what lies between them shares it out
      cut = (((bows[bay] ?? bow) * hang) / long) * (1 - share) - ((bowEnd * hang) / long) * share,
      point = mix(along(one, share + cut), along(other, share + cut), across);
    point[1] += over - dip * hang * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, share * 0.9 + 0.1)));
    return point;
  }
  for (let bay = 0; skin && bay + 1 < ribs.length; bay++)
    sampleSurface(builder, ...cells, (u, v) => skinAt(bay, u, v), cloth, { back: true, tag: () => 0 });
  let hung = 0;
  for (const set of told ? [told].flat() : []) hung += hang({ ...SHEETS, ...set });
  return { skinAt, sheets: hung };

  function hang({ rows, from, to, wide, long, ragged, gap, under, colour: tint, missing, kind, sag }) {
    const stuff = C(tint);
    let count = 0;
    for (let bay = 0; bay + 1 < ribs.length; bay++)
      for (let row = 0; row < rows; row++) {
        const share = from + ((to - from) * (row + 0.5)) / rows,
          line = Array.from({ length: 13 }, (_, i) => skinAt(bay, 0.04 + (0.92 * i) / 12, share)),
          reach = Math.hypot(...line[0].map((value, axis) => value - line[12][axis])),
          many = Math.floor(reach / (wide + gap)),
          lengths = 0.55 + 0.45 * Math.sin(row * 1.7 + bay); // a row of long ones, then one of short
        for (let i = 0; i < many; i++) {
          if (random() < missing) continue;
          const [a, b] = [along(line, i / many), along(line, (i + 1) / many)].map(([x, y, z]) => [x, y - under, z]),
            drop = long * (1 - ragged * random()) * (0.75 + 0.35 * lengths),
            aged = 0.82 + 0.24 * random(),
            color = stuff.map(value => value * aged);
          if (kind === 'swags') swag(a, b, { drop, sag: sag * (0.7 + 0.6 * random()), color, phase: random() * 6 });
          else strip(a, b, { drop, wide: wide * (0.86 + 0.2 * random()), color });
          count++;
        }
      }
    return count;
  }
  function strip(a, b, { drop, wide, color }) {
    const flat = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
      [x, y, z] = mix(a, b, 0.5);
    hungCloth(builder, {
      ...{ x, y, z, ry: Math.atan2(-(b[2] - a[2]), b[0] - a[0]) + (random() - 0.5) * 0.12 },
      ...{ w: wide, h: drop, tilt: (b[1] - a[1]) / flat, slack: 0.3, seed: random(), weight: 0.55, color },
    });
  }
  // held at both its upper corners it falls between them in a loop, in folds that gather towards those corners
  function swag(a, b, { drop, sag, color, phase }) {
    const flat = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
      [ox, oz] = [-(b[2] - a[2]) / flat, (b[0] - a[0]) / flat];
    sampleSurface(
      builder,
      8,
      6,
      (u, v) => {
        const [x, y, z] = mix(a, b, u),
          loose = 4 * u * (1 - u),
          fold = Math.sin(v * 13 + phase + u * 1.3) * 0.09 * (0.4 + loose) + (v - 0.5) * 0.3;
        return [x + ox * fold, y - loose * sag * (0.35 + 0.65 * v) - drop * v * (0.55 + 0.45 * loose), z + oz * fold];
      },
      (u, v) => color.map(value => value * (0.93 + 0.07 * Math.sin(v * 13 + phase))),
      { back: true, tag: (u, v) => clothTag(CLOTH_HOLD.hung, drop * v * 0.4 * (4 * u * (1 - u)), 0.2) },
    );
  }
}
