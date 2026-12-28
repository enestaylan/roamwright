/**
 * The short hair of a near face (person-hair.js): the brows, each person's in a line of their own, and the lashes along the lids.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unitInPlace } from '../../math/numbers/vectors.js';
import { HEAD, HEAD_BONES } from '../bodies/figure-bones.js';
import { SEEDS, STRAND, drawLock, layLock } from './hair-ribbon.js';
import { BROW, EYE } from './head-form.js';
import { along, lidEdge } from './head-mesh-folds.js';
import { headNear } from './head-near.js';

const BROW_HAIRS = 620,
  BROW_ENDS = [BROW[0][0] - 1, BROW[BROW.length - 1][0]],
  BROW_SHADE = 0.72, // how much of a brow's colour the skin between its hairs has
  // the lashes: whether of the upper lid, how many, how long, how thick (millimetres) and how much of their colour they have. Those
  // of the lower lid are short and fine, and hardly seen.
  LASHES = [
    { up: 1, count: 120, long: 4.6, wide: 0.055, pale: 0 },
    { up: -1, count: 34, long: 2, wide: 0.028, pale: 0.45 },
  ];

/**
 * How a person's brows lie, from the line of the sculpted head's (millimetres; none: as it is).
 * @typedef {object} BrowForm
 * @property {number} [up] - How much higher they lie all along,
 * @property {number} [arch] - how much higher again two thirds of the way out,
 * @property {number} [tail] - and at their outer end.
 * @property {number} [apart] - How much further from the middle they begin,
 * @property {number} [long] - and how much further out they end.
 * @property {number} [dense=1] - How closely their hairs stand.
 * @property {number} [thins=0] - How much they thin out toward their outer ends, in breadth and number, 0 to 1.
 */
/**
 * The brows of a look: where they begin and end; the height of their line at a share of the way along it, and how far their hair
 * stands above and below that; how closely it grows.
 *
 * @param {object} look
 * @param {number} [look.brow=1] How strong the brows are; 0 for none.
 * @param {object} [look.browForm] How they differ from the common ones: higher, more arched, longer, thicker.
 * @returns {object} The brow.
 */
function browOf({ brow = 1, browForm: { up = 0, arch = 0, tail = 0, apart = 0, long = 0, dense = 1, thins = 0 } = {} }) {
  const [inner, outer] = [BROW_ENDS[0] + apart, BROW_ENDS[1] + long];
  return {
    inner,
    outer,
    line: u =>
      along(BROW, clamp(lerp(inner, outer, u), BROW[0][0], BROW_ENDS[1])) +
      up +
      arch * Math.exp(-(((u - 0.62) / 0.3) ** 2)) +
      tail * sstep(0.45, 1, u),
    band: u => (4.1 * sstep(-0.14, 0.2, u) * sstep(1.25, 0.35, u) + 0.9) * lerp(0.6, 1.2, brow) * (1 - 0.6 * thins * sstep(0.35, 1, u)),
    keeps: u => 1 - 0.75 * thins * sstep(0.4, 1, u),
    dense: dense * Math.min(1.35, 0.68 + 0.32 * brow),
  };
}

/**
 * Grows a person's brows, hair by hair, along the ridge over each eye.
 *
 * @param {object} grown The mesh the hair goes into, the person's own shape of face and their chance (`growHair` makes it).
 * @param {object} look The person's look.
 */
function growBrows(grown, look) {
  if ((look.brow ?? 1) <= 0) return;
  const { chance } = grown,
    thick = look.brow ?? 1,
    { inner, outer, line, band, dense, keeps } = browOf(look),
    count = Math.round(BROW_HAIRS * dense);
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++) {
      const u = (i + chance()) / count,
        x = lerp(inner, outer, u),
        // closest along its middle, thin at the tail, and ragged above and below
        row = (chance() + chance() + chance()) / 1.5 - 1,
        y = line(u) + row * band(u) - 0.5;
      // onto the skin in front
      let z = 110;
      for (let k = 0; k < 40; k++) z -= Math.max(0, headNear.distance(x, y, z)) * 0.8;
      if (look.browGap?.(side * x, y)) continue;
      if (look.browForm?.thins && chance() > keeps(u)) continue;
      const lean = lerp(0.95, -0.34, sstep(0, 0.5, u)) - 0.2 * row,
        path = layLock([side * x, y, z], {
          long: lerp(4.4, 6.6, chance()) * lerp(0.85, 1.05, thick) * lerp(1, 0.72, u),
          lift: 0.12,
          bend: 0,
          off: 0.18 + 0.27 * chance(), // close to the skin: what stands off it reads as a scribble
          segments: look.ribbon > 1 ? 2 : 3,
          flow: (q, out) => {
            out[0] = side * Math.cos(lean);
            out[1] = Math.sin(lean);
            out[2] = -0.3;
          },
        });
      drawLock(grown, path, {
        wide: lerp(0.042, 0.078, chance()) * lerp(0.66, 1.1, Math.min(1, thick)) * lerp(1, 0.7, Math.abs(row)),
        kind: STRAND.single,
        colour: look.browColour ?? look.colour,
        tone: lerp(0.9, 1.7, chance()),
        seed: Math.floor(chance() * SEEDS),
        bones: (t, p, held) => held.push(HEAD_BONES.brow[side < 0 ? 0 : 1], 0.92, HEAD, 1),
        shade: () => 0.9,
        taper: 0.8,
      });
    }
}

/**
 * Grows the lashes of both eyes, on lids that move.
 *
 * @param {object} grown As {@link growBrows}'s.
 * @param {object} look The person's look.
 * @param {object} head Their head, whose lids the lashes follow.
 */
function growLashes(grown, look, head) {
  const { chance } = grown,
    [cx, cy, cz] = EYE.at,
    own = look.lash ?? 1,
    colour = look.lashColour ?? [0.012, 0.009, 0.007];
  for (const side of [-1, 1])
    for (const { up, count, long, wide, pale } of LASHES)
      for (let i = 0; i < count; i++) {
        const u = lerp(up > 0 ? 0.1 : 0.3, 0.985, (i + 0.8 * chance()) / count),
          [x, y, z] = lidEdge(u, up, EYE.lid - 0.35),
          clump = Math.sin(i * 1.7) * 0.12,
          fan = (u - 0.42) * 1.15 + clump,
          far = long * own * (0.5 + 0.5 * sstep(0.05, 0.7, u)) * lerp(0.75, 1.1, chance()),
          // out from the ball first, then curving away from the opening
          start = unitInPlace([(x - cx) / 14 + fan * 0.4, up * 0.1, (z - cz) / 14 + 0.35]),
          points = [];
        for (let s = 0; s <= 3; s++) {
          const t = s / 3;
          points.push([
            side * (x + (start[0] + fan * 0.35 * t) * far * t),
            y + (start[1] + up * 0.62 * t) * far * t,
            z + start[2] * far * t * (1 - 0.22 * t),
          ]);
        }
        const share = up > 0 ? head.lidShare(u) : 0;
        drawLock(
          grown,
          { points, outs: points.map(() => unitInPlace([side * (x - cx), up * 6 + (y - cy), 9])) },
          {
            wide: wide * own,
            colour: colour.map((v, k) => lerp(v, (look.browColour ?? look.colour)[k], pale)),
            seed: Math.floor(chance() * SEEDS),
            bones: (t, p, held) => {
              if (share > 0.01) held.push(HEAD_BONES.lid, share);
              held.push(HEAD, 1);
            },
            kind: STRAND.single,
            shade: () => 0.85,
            taper: 0.86,
          },
        );
      }
}

/**
 * How much of their brows' colour the skin under them has at a place, for a person with this look (person-hair.js's HairLook).
 *
 * @returns {(x: number, y: number, z: number) => number} The share at a place of the head, millimetres.
 */
function browsOf(look) {
  if ((look.brow ?? 1) <= 0) return () => 0;
  const { inner, outer, line, band, dense } = browOf(look);
  return (x, y, z) => {
    const u = (Math.abs(x) - inner) / (outer - inner);
    if (z < 40 || u < -0.15 || u > 1.15 || look.browGap?.(x, y)) return 0;
    const at = clamp(u, 0, 1),
      off = (y - line(at)) / band(at);
    return BROW_SHADE * Math.min(1, dense) * Math.exp(-off * off) * sstep(-0.15, 0.2, u) * sstep(1.15, 0.65, u);
  };
}

export { browOf, browsOf, growBrows, growLashes };
