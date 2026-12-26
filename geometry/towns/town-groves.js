/**
 * The trees a town grows outside its walls: groves of old ones standing about a middle, and nursery rows of young ones set out in lines to be lifted and
 * sold. It says where each stands, on dry ground only; which tree it is, is whoever draws them's.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { growTownGroves } from 'roamwright/geometry/towns/town-groves.js';
 *
 * const kit = { f: { water: 0, world: (u, v) => [u, -v] }, Y: () => 4, solid: () => {} },
 *   trees = growTownGroves(kit, { groves: [{ u: 0, v: 40, r: 30, n: 9 }], nursery: [{ u: 60, v: 0, rows: 4, per: 12, gap: 1.4, row: 2 }] }, mulberry32(3));
 * ```
 *
 * @level part
 * @need a grove of old trees by a town, or a nursery of young ones in rows
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';

const OLD = { size: 0.7, spread: 0.5, apart: 7, tries: 6 }, // a grove tree's scale (1: ~14 m tall): least, and how much more; metres apart at least; places tried for each
  YOUNG = { size: 0.12, spread: 0.07, shake: 0.3 }, // a nursery tree's scale, and how far off its line it stands, metres
  BOLE = 0.8, // metres: half the side of the collider round an old tree's bole, at scale 1
  DRY = 1.2, // metres a tree's foot stands over the water at the least
  SINK = 0.25; // metres a tree's foot is set into the ground, so no root shows air on a slope

/**
 * Grows them.
 *
 * @param {object} kit The town's: `f`, its frame (`world(u, v)` gives a place's x and z; `water` is its water's level), `Y(u, v)`, the ground's height, and
 *   `solid(u, v, halfWide, halfDeep)`, which an old tree's bole is told to.
 * @param {object} grown
 * @param {{ u: number, v: number, r: number, n: number }[]} [grown.groves] Each about a middle, metres in the town's frame: its radius and its trees.
 * @param {{ u: number, v: number, turn?: number, rows: number, per: number, gap: number, row: number }[]} [grown.nursery] `rows` rows, `row` metres apart, of
 *   `per` trees each `gap` metres apart, the first tree at (u, v) and the rows running along `turn` (0: along +u).
 * @param {() => number} rng
 * @returns {Float32Array} Sixteen numbers a tree, its place in the land; a tree of scale 1 is an old one of full height.
 */
export function growTownGroves(kit, { groves = [], nursery = [] }, rng) {
  const matrices = [],
    plant = (u, v, s) => {
      const y = kit.Y(u, v);
      if (y < kit.f.water + DRY) return false;
      const [x, z] = kit.f.world(u, v);
      matrices.push(TRS(x, y - SINK, z, s, s * (0.9 + rng() * 0.2), s, rng() * TAU).toArray());
      return true;
    };
  for (const g of groves) {
    const stood = [];
    for (let i = 0; i < g.n; i++)
      for (let t = 0; t < OLD.tries; t++) {
        const a = rng() * TAU,
          d = Math.sqrt(rng()) * g.r,
          u = g.u + Math.cos(a) * d,
          v = g.v + Math.sin(a) * d;
        if (stood.some(([su, sv]) => Math.hypot(u - su, v - sv) < OLD.apart)) continue;
        const s = OLD.size + rng() * OLD.spread;
        if (plant(u, v, s)) {
          stood.push([u, v]);
          kit.solid(u, v, BOLE * s, BOLE * s);
        }
        break;
      }
  }
  for (const n of nursery) {
    const c = Math.cos(n.turn ?? 0),
      s = Math.sin(n.turn ?? 0);
    for (let r = 0; r < n.rows; r++)
      for (let i = 0; i < n.per; i++) {
        const along = i * n.gap + (rng() - 0.5) * YOUNG.shake,
          across = r * n.row + (rng() - 0.5) * YOUNG.shake;
        plant(n.u + along * c - across * s, n.v + along * s + across * c, YOUNG.size + rng() * YOUNG.spread);
      }
  }
  return new Float32Array(matrices.flat());
}
